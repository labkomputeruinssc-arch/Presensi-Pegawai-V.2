/** * APLIKASI PRESENSI PEGAWAI - BACKEND CORE (LENGKAP)
 * Menangani Database Google Sheets, GPS Validation, Auth, CRUD, dan Google Drive.
 */

// Gunakan function agar selalu dapat spreadsheet yang benar
function getSS() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    // Fallback: pakai ID spreadsheet (ganti dengan ID spreadsheet Anda)
    // ss = SpreadsheetApp.openById('YOUR_SPREADSHEET_ID');
    throw new Error('Spreadsheet tidak ditemukan. Pastikan script terhubung ke spreadsheet.');
  }
  return ss;
}

function doGet() {
  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle('Presensi Mobile Pro v3')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/** * SISTEM LOGIN
 * Kolom Users: [0]ID, [1]Nama, [2]Jabatan, [3]Phone, [4]Role, [5]Password
 */
function checkLogin(phone, password) {
  try {
    const sheet = getSS().getSheetByName('Users');
    const data = sheet.getDataRange().getValues();
    
    for (let i = 1; i < data.length; i++) {
      if (data[i][3].toString() == phone && data[i][5].toString() == password) {
        return {
          success: true,
          user: {
            id: data[i][0],
            nama: data[i][1],
            jabatan: data[i][2],
            phone: data[i][3],
            role: data[i][4],
            attendanceMode: String(data[i][7] || 'normal').trim().toLowerCase()
          }
        };
      }
    }
    return { success: false, message: "Nomor HP atau Password salah!" };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

/** * PROSES ABSENSI (MASUK & KELUAR) 
 * Wajib Selfie dan Validasi GPS
 */
function submitAttendance(type, lat, lng, userId, selfieData) {
  var mode = getUserAttendanceMode(userId);
  if (mode === 'disabled') {
    return { success: false, message: 'Akses absensi untuk akun ini sedang dinonaktifkan admin.' };
  }
  if (mode === 'qr_only') {
    return { success: false, message: 'Akun ini wajib absen melalui pemindaian QR dari admin.' };
  }

  return processAttendance(type, lat, lng, userId, selfieData, {
    requireSelfie: true,
    source: 'selfie'
  });
}

function submitAttendanceByQr(type, lat, lng, userId, qrToken) {
  try {
    var settings = getSettings();
    var qrEnabled = String(settings.qr_attendance_enabled || '0') === '1';
    var mode = getUserAttendanceMode(userId);

    if (mode === 'disabled') {
      return { success: false, message: 'Akses absensi untuk akun ini sedang dinonaktifkan admin.' };
    }

    if (!qrEnabled && mode !== 'qr_only') {
      return { success: false, message: 'Mode absensi QR belum diaktifkan admin.' };
    }

    var validation = validateAttendanceQrToken(qrToken);
    if (!validation.valid) {
      return { success: false, message: validation.message || 'QR tidak valid atau sudah kedaluwarsa.' };
    }

    return processAttendance(type, lat, lng, userId, '', {
      requireSelfie: false,
      source: 'qr'
    });
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

function processAttendance(type, lat, lng, userId, selfieData, options) {
  try {
    options = options || {};
    var requireSelfie = options.requireSelfie !== false;
    const settings = getSettings();
    const nearestOffice = getNearestOfficePoint(lat, lng, getOfficePointsFromSettings(settings));
    
    if (!nearestOffice.point || nearestOffice.dist > nearestOffice.point.rad) {
      return { success: false, message: "Gagal! Anda berada di luar radius kantor (" + Math.round(nearestOffice.dist || 0) + "m)." };
    }

    if (requireSelfie && !selfieData) {
      return { success: false, message: "Wajib mengambil foto selfie!" };
    }

    var photoUrl = '';
    if (selfieData) {
      photoUrl = saveFileToDrive(selfieData, 'Selfie_' + userId + '_' + Date.now() + '.jpg');
    }

    const sheet = getSS().getSheetByName('Attendance');
    const data = sheet.getDataRange().getValues();
    const nowDate = new Date();
    const tz = getSS().getSpreadsheetTimeZone();
    const today = Utilities.formatDate(nowDate, tz, "yyyy-MM-dd");
    const now = Utilities.formatDate(nowDate, tz, "HH:mm:ss");
    const userShiftName = getUserAssignedShift(userId);

    if (type === 'IN') {
      // Cek double absen masuk
      for (let i = 1; i < data.length; i++) {
        let recordDate = data[i][2];
        if (recordDate instanceof Date) {
          recordDate = Utilities.formatDate(recordDate, tz, "yyyy-MM-dd");
        }
        if (data[i][1] == userId && recordDate == today) {
          return { success: false, message: "Anda sudah absen masuk hari ini!" };
        }
      }

      const shiftMeta = resolveShiftMeta(now, settings, userShiftName);
      const attendanceStatus = buildAttendanceStatus(shiftMeta);
      const attendanceShift = (shiftMeta.shift && shiftMeta.shift.name) ? shiftMeta.shift.name : '';

      // [0]id, [1]userId, [2]tgl, [3]jamIn, [4]jamOut, [5]lat, [6]lng, [7]latOut, [8]lngOut, [9]status, [10]photoIn, [11]photoOut, [12]shift
      sheet.appendRow([Utilities.getUuid(), userId, today, now, "", lat, lng, "", "", attendanceStatus, photoUrl, "", attendanceShift]);
      var successMessage = "Absen Masuk Berhasil!" + (shiftMeta.shift ? " " + shiftMeta.shift.name : "");
      if (!requireSelfie) successMessage += ' (QR)';

      return {
        success: true,
        message: successMessage,
        serverTime: now,
        serverDate: today,
        serverTs: nowDate.getTime(),
        shift: shiftMeta.shift ? shiftMeta.shift.name : '',
        lateMinutes: shiftMeta.lateMinutes || 0,
        status: attendanceStatus
      };
    } else {
      // Cari data masuk hari ini untuk diupdate
      for (let i = data.length - 1; i >= 1; i--) {
        let recordDate = data[i][2];
        if (recordDate instanceof Date) {
          recordDate = Utilities.formatDate(recordDate, tz, "yyyy-MM-dd");
        }
        if (data[i][1] == userId && recordDate == today) {
          if (data[i][4] !== "") return { success: false, message: "Anda sudah absen keluar hari ini!" };
          
          sheet.getRange(i + 1, 5).setValue(now); // Jam Keluar
          sheet.getRange(i + 1, 8).setValue(lat); // Lat Out
          sheet.getRange(i + 1, 9).setValue(lng); // Lng Out
          sheet.getRange(i + 1, 12).setValue(photoUrl); // Foto Keluar di kolom terpisah
          var outMessage = 'Absen Keluar Berhasil!';
          if (!requireSelfie) outMessage += ' (QR)';
          return { success: true, message: outMessage, serverTime: now, serverDate: today, serverTs: nowDate.getTime() };
        }
      }
      return { success: false, message: "Anda belum melakukan absen masuk!" };
    }
  } catch (e) { 
    return { success: false, message: e.toString() }; 
  }
}

/** * PENGAJUAN IZIN & UPLOAD LAMPIRAN
 */
function submitPermit(permitData) {
  try {
    let fileUrl = "";
    if (permitData.fileData && permitData.fileName) {
      fileUrl = saveFileToDrive(permitData.fileData, permitData.fileName);
    }
    
    const sheet = getSS().getSheetByName('Permits');
    sheet.appendRow([
      Utilities.getUuid(),
      permitData.userId,
      permitData.date,
      permitData.type,
      permitData.reason,
      "Menunggu",
      fileUrl
    ]);
    return { success: true, message: "Izin berhasil diajukan!" };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

function updatePermitStatus(id, status) {
  try {
    const sheet = getSS().getSheetByName('Permits');
    const data = sheet.getDataRange().getValues();
    for (let i = 1; i < data.length; i++) {
      if (data[i][0] == id) {
        sheet.getRange(i + 1, 6).setValue(status);
        return { success: true };
      }
    }
    return { success: false, message: "ID Izin tidak ditemukan." };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

/** * MANAJEMEN PEGAWAI (CRUD)
 */
function addUser(userData) {
  try {
    const sheet = getSS().getSheetByName('Users');
    var attendanceMode = sanitizeAttendanceMode(userData.attendanceMode || 'normal');
    sheet.appendRow([
      Utilities.getUuid(),
      userData.nama,
      userData.jabatan,
      userData.phone,
      userData.role,
      userData.password,
      userData.shift || '',
      attendanceMode
    ]);
    return { success: true, message: "Pegawai berhasil ditambahkan!" };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

function editUser(userData) {
  try {
    const sheet = getSS().getSheetByName('Users');
    const data = sheet.getDataRange().getValues();
    var attendanceMode = sanitizeAttendanceMode(userData.attendanceMode || 'normal');
    for (let i = 1; i < data.length; i++) {
      if (data[i][0] == userData.id) {
        sheet.getRange(i + 1, 2, 1, 7).setValues([[
          userData.nama,
          userData.jabatan,
          userData.phone,
          userData.role,
          userData.password,
          userData.shift || '',
          attendanceMode
        ]]);
        return { success: true, message: "Data pegawai diperbarui!" };
      }
    }
    return { success: false };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

function deleteUser(id) {
  try {
    const sheet = getSS().getSheetByName('Users');
    const data = sheet.getDataRange().getValues();
    for (let i = 1; i < data.length; i++) {
      if (data[i][0] == id) {
        sheet.deleteRow(i + 1);
        return { success: true, message: "Pegawai dihapus!" };
      }
    }
    return { success: false };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

/** * DATA AGGREGATION & ADMIN DASHBOARD
 */
function getDashboardData(userId, role) {
  try {
    const att = getSheetData('Attendance');
    const permits = getSheetData('Permits');
    const users = getSheetData('Users');
    const settings = getSettings();
    const tz = getSS().getSpreadsheetTimeZone();
    const today = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd");

    const res = {
      currentUserMode: getUserAttendanceMode(userId),
      stats: {
        totalPegawai: users.length - 1,
        absenHariIni: att.filter(r => r[2] == today).length,
        izinPending: permits.filter(r => r[5] == "Menunggu").length
      },
      history: att.filter(r => r[1] == userId).slice(-10).reverse(),
      userPermits: permits.filter(r => r[1] == userId).slice(-10).reverse(),
      allPermits: permits.slice(1).reverse(),
      allAttendance: att.slice(1).reverse().map(r => {
        var row = normalizeAttendanceRow(r);
        var found = users.find(u => u[0] == r[1]);
        var userName = found ? found[1] : "Anonim";
        var mapsUrl = 'https://www.google.com/maps?q=' + row[5] + ',' + row[6];
        return row.concat([mapsUrl, userName]);
      }),
      allUsers: users.slice(1),
      settings: settings
    };
    return res;
  } catch (e) {
    return { error: e.toString() };
  }
}

/** * PENGATURAN SISTEM
 */
function updateOfficeSettings(lat, lng, radius) {
  try {
    var officePoints = [];

    if (Array.isArray(lat)) {
      officePoints = lat;
    } else if (typeof lat === 'string' && lng === undefined && radius === undefined) {
      officePoints = JSON.parse(lat || '[]');
    } else {
      officePoints = [{
        name: 'Titik 1',
        lat: parseFloat(lat) || 0,
        lng: parseFloat(lng) || 0,
        rad: parseInt(radius, 10) || 100
      }];
    }

    officePoints = sanitizeOfficePoints(officePoints);
    if (!officePoints.length) {
      throw new Error('Minimal satu titik kantor harus tersedia.');
    }

    updateSettingsValues(buildOfficeSettingsPayload(officePoints));

    return { success: true, message: "Lokasi kantor diperbarui!" };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

function updateLetterheadSettings(payload) {
  try {
    updateSettingsValues({
      kop_nama_instansi: payload.namaInstansi || '',
      kop_nama_unit: payload.namaUnit || '',
      kop_alamat: payload.alamat || '',
      kop_kota: payload.kota || '',
      kop_kontak: payload.kontak || '',
      kop_logo_url: payload.logoUrl || ''
    });

    return { success: true, message: "Identitas kop surat berhasil disimpan!" };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

function updateWorkShiftSettings(payload) {
  try {
    var shifts = sanitizeShiftData(payload.shifts || []);

    updateSettingsValues({
      work_start: payload.workStart || '',
      work_end: payload.workEnd || '',
      work_tolerance: parseInt(payload.tolerance, 10) || 0,
      break_start: payload.breakStart || '',
      break_end: payload.breakEnd || '',
      shift_data: JSON.stringify(shifts),
      qr_attendance_enabled: payload.qrAttendanceEnabled ? '1' : '0'
    });

    return { success: true, message: 'Jam kerja & shift berhasil disimpan!' };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

function getMonthlyAttendanceReport(month) {
  try {
    if (!month) {
      return { success: false, message: 'Bulan laporan wajib dipilih.' };
    }

    var att = getSheetData('Attendance').slice(1);
    var users = getSheetData('Users').slice(1);
    var settings = getSettings();
    var userMap = {};

    users.forEach(function(user) {
      userMap[user[0]] = {
        nama: user[1] || 'Anonim',
        jabatan: user[2] || '-'
      };
    });

    var rows = att.filter(function(row) {
      return row[2] && String(row[2]).indexOf(month) === 0;
    }).map(function(row, index) {
      row = normalizeAttendanceRow(row);
      var found = userMap[row[1]] || { nama: 'Anonim', jabatan: '-' };
      return {
        no: index + 1,
        tanggal: row[2] || '-',
        nama: found.nama,
        jabatan: found.jabatan,
        jamMasuk: row[3] || '-',
        jamKeluar: row[4] || '-',
        shift: row[12] || '-',
        status: row[9] || 'Hadir'
      };
    });

    return {
      success: true,
      month: month,
      letterhead: {
        namaInstansi: settings.kop_nama_instansi || '',
        namaUnit: settings.kop_nama_unit || '',
        alamat: settings.kop_alamat || '',
        kota: settings.kop_kota || '',
        kontak: settings.kop_kontak || '',
        logoUrl: settings.kop_logo_url || ''
      },
      office: {
        lat: settings.office_lat || '',
        lng: settings.office_lng || '',
        radius: settings.radius || '',
        points: getOfficePointsFromSettings(settings)
      },
      rows: rows,
      total: rows.length,
      generatedAt: Utilities.formatDate(new Date(), getSS().getSpreadsheetTimeZone(), 'yyyy-MM-dd HH:mm:ss')
    };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

/** * HELPER FUNCTIONS
 */
function saveFileToDrive(base64Data, fileName) {
  const folderName = "Presensi_App_Data";
  let folders = DriveApp.getFoldersByName(folderName);
  let folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(folderName);
  
  const contentType = base64Data.substring(5, base64Data.indexOf(';'));
  const bytes = Utilities.base64Decode(base64Data.split(',')[1]);
  const blob = Utilities.newBlob(bytes, contentType, fileName);
  const file = folder.createFile(blob);
  
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return file.getUrl();
}

function getSettings() {
  const d = getSS().getSheetByName('Settings').getDataRange().getValues();
  const s = {}; 
  d.forEach(r => s[r[0]] = r[1]); 
  return s;
}

function updateSettingsValues(entries) {
  const sheet = getSS().getSheetByName('Settings');
  const data = sheet.getDataRange().getValues();
  const keyMap = {};

  for (var i = 0; i < data.length; i++) {
    keyMap[String(data[i][0]).trim().toLowerCase()] = i + 1;
  }

  Object.keys(entries).forEach(function(key) {
    var normalizedKey = String(key).trim().toLowerCase();
    if (keyMap[normalizedKey]) {
      sheet.getRange(keyMap[normalizedKey], 2).setValue(entries[key]);
    } else {
      sheet.appendRow([key, entries[key]]);
    }
  });
}

/** Fungsi terpisah untuk ambil koordinat kantor - dipanggil langsung dari frontend */
function getOfficeLocation() {
  try {
    var s = getSettings();
    var officePoints = getOfficePointsFromSettings(s);
    var primary = officePoints[0] || { lat: 0, lng: 0, rad: 100, name: 'Titik 1' };
    return {
      lat: primary.lat,
      lng: primary.lng,
      rad: primary.rad,
      points: officePoints
    };
  } catch(e) {
    return { lat: 0, lng: 0, rad: 100, points: [], error: e.toString() };
  }
}

function getOfficePointsFromSettings(settings) {
  var raw = settings && settings.office_points;
  if (raw) {
    try {
      var parsed = JSON.parse(raw);
      var sanitized = sanitizeOfficePoints(parsed);
      if (sanitized.length) return sanitized;
    } catch (e) {}
  }

  var fallbackLat = parseFloat(settings && settings.office_lat) || 0;
  var fallbackLng = parseFloat(settings && settings.office_lng) || 0;
  var fallbackRad = parseInt(settings && settings.radius, 10) || 100;
  if (!fallbackLat && !fallbackLng) return [];

  return [{
    name: 'Titik 1',
    lat: fallbackLat,
    lng: fallbackLng,
    rad: fallbackRad
  }];
}

function sanitizeOfficePoints(points) {
  return (points || []).map(function(point, index) {
    return {
      name: point && point.name ? String(point.name) : ('Titik ' + (index + 1)),
      lat: parseFloat(point && point.lat) || 0,
      lng: parseFloat(point && point.lng) || 0,
      rad: parseInt(point && (point.rad || point.radius), 10) || 100
    };
  }).filter(function(point) {
    return point.lat || point.lng;
  });
}

function sanitizeShiftData(shifts) {
  return (shifts || []).map(function(shift, index) {
    return {
      name: shift && shift.name ? String(shift.name).trim() : ('Shift ' + (index + 1)),
      in: shift && shift.in ? String(shift.in).trim() : '',
      out: shift && shift.out ? String(shift.out).trim() : '',
      tolerance: parseInt(shift && shift.tolerance, 10) || 0
    };
  }).filter(function(shift) {
    return shift.in && shift.out;
  });
}

function resolveShiftMeta(nowTime, settings, assignedShiftName) {
  var shifts = [];
  if (settings && settings.shift_data) {
    try {
      shifts = sanitizeShiftData(JSON.parse(settings.shift_data) || []);
    } catch (e) {
      shifts = [];
    }
  }

  if (!shifts.length && settings && settings.work_start && settings.work_end) {
    shifts = sanitizeShiftData([{
      name: 'Shift Utama',
      in: settings.work_start,
      out: settings.work_end,
      tolerance: parseInt(settings.work_tolerance, 10) || 0
    }]);
  }

  if (!shifts.length) {
    return { shift: null, lateMinutes: 0, tolerance: 0 };
  }

  var nowMinutes = parseTimeToMinutes(nowTime);

  var assignedShift = null;
  if (assignedShiftName) {
    var normalizedAssigned = String(assignedShiftName).trim().toLowerCase();
    assignedShift = shifts.find(function(shift) {
      return String(shift.name || '').trim().toLowerCase() === normalizedAssigned;
    }) || null;
  }

  if (assignedShift) {
    var assignedStart = parseTimeToMinutes(assignedShift.in);
    var assignedDiff = ((nowMinutes - assignedStart + 720) % 1440) - 720;
    return {
      shift: assignedShift,
      lateMinutes: assignedDiff > 0 ? assignedDiff : 0,
      tolerance: parseInt(assignedShift.tolerance, 10) || 0
    };
  }

  var nearest = null;

  shifts.forEach(function(shift) {
    var shiftStart = parseTimeToMinutes(shift.in);
    var delta = Math.abs(nowMinutes - shiftStart);
    var circularDistance = Math.min(delta, 1440 - delta);
    if (!nearest || circularDistance < nearest.distance) {
      nearest = {
        shift: shift,
        shiftStart: shiftStart,
        distance: circularDistance
      };
    }
  });

  var signedDiff = ((nowMinutes - nearest.shiftStart + 720) % 1440) - 720;
  var lateMinutes = signedDiff > 0 ? signedDiff : 0;
  var tolerance = parseInt(nearest.shift.tolerance, 10) || 0;

  return {
    shift: nearest.shift,
    lateMinutes: lateMinutes,
    tolerance: tolerance
  };
}

function buildAttendanceStatus(shiftMeta) {
  if (!shiftMeta || !shiftMeta.shift) {
    return 'Hadir';
  }

  if (shiftMeta.lateMinutes > shiftMeta.tolerance) {
    return 'Telat ' + shiftMeta.lateMinutes + ' menit (' + shiftMeta.shift.name + ')';
  }

  return 'Hadir (' + shiftMeta.shift.name + ')';
}

function parseTimeToMinutes(timeText) {
  var parts = String(timeText || '').split(':');
  var h = parseInt(parts[0], 10) || 0;
  var m = parseInt(parts[1], 10) || 0;
  return (h * 60) + m;
}

function buildOfficeSettingsPayload(officePoints) {
  var primary = officePoints[0] || { lat: 0, lng: 0, rad: 100 };
  return {
    office_lat: primary.lat,
    office_lng: primary.lng,
    radius: primary.rad,
    office_points: JSON.stringify(officePoints)
  };
}

function getNearestOfficePoint(lat, lng, officePoints) {
  var nearest = { point: null, dist: Number.MAX_SAFE_INTEGER };
  (officePoints || []).forEach(function(point) {
    var dist = calculateDistance(lat, lng, point.lat, point.lng);
    if (dist < nearest.dist) {
      nearest = { point: point, dist: dist };
    }
  });
  return nearest;
}

/** Ambil semua data pegawai */
function getUsers() {
  try {
    var data = getSheetData('Users');
    return data.slice(1); // Tanpa header
  } catch(e) {
    return [];
  }
}

/** Ambil log absensi */
function getAttendanceLog() {
  try {
    var att = getSheetData('Attendance');
    var users = getSheetData('Users');
    return att.slice(1).reverse().map(function(r) {
      var row = normalizeAttendanceRow(r);
      var found = users.find(function(u) { return u[0] == r[1]; });
      var userName = found ? found[1] : 'Anonim';
      var mapsUrl = 'https://www.google.com/maps?q=' + row[5] + ',' + row[6];
      return row.concat([mapsUrl, userName]);
    });
  } catch(e) {
    return [];
  }
}

function getUserAssignedShift(userId) {
  var users = getSheetData('Users');
  for (var i = 1; i < users.length; i++) {
    if (String(users[i][0]) == String(userId)) {
      return String(users[i][6] || '').trim();
    }
  }
  return '';
}

function normalizeAttendanceRow(row) {
  var cloned = (row || []).slice();
  if (!cloned[12]) {
    cloned[12] = extractShiftFromStatus(cloned[9]);
  }
  return cloned;
}

function extractShiftFromStatus(status) {
  var text = String(status || '');
  var match = text.match(/\(([^)]+)\)\s*$/);
  return match ? String(match[1]).trim() : '';
}

function getSheetData(n) { 
  const sheet = getSS().getSheetByName(n);
  if (!sheet) return [];
  
  var data = sheet.getDataRange().getValues();
  var tz = sheet.getParent().getSpreadsheetTimeZone();
  // Automatically convert ALL dates to strings globally
  // This prevents google.script.run from silently crashing!
  return data.map(function(row) {
    return row.map(function(cell) {
      if (cell instanceof Date) {
        if (cell.getFullYear() === 1899) {
          return Utilities.formatDate(cell, tz, "HH:mm:ss");
        }
        return Utilities.formatDate(cell, tz, "yyyy-MM-dd");
      }
      return cell;
    });
  });
}

function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371e3; // Meter
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

/**
 * Kembalikan waktu server (Apps Script) untuk sinkronisasi jam client
 */
function getServerTime() {
  try {
    var tz = getSS().getSpreadsheetTimeZone();
    var now = new Date();
    return {
      now: now.getTime(),
      formattedDate: Utilities.formatDate(now, tz, 'yyyy-MM-dd'),
      formattedTime: Utilities.formatDate(now, tz, 'HH:mm:ss'),
      timeZone: tz
    };
  } catch (e) {
    return { error: e.toString() };
  }
}

function getUserAttendanceMode(userId) {
  var users = getSheetData('Users');
  for (var i = 1; i < users.length; i++) {
    if (String(users[i][0]) == String(userId)) {
      return sanitizeAttendanceMode(users[i][7]);
    }
  }
  return 'normal';
}

function sanitizeAttendanceMode(mode) {
  var normalized = String(mode || '').trim().toLowerCase();
  if (normalized === 'disabled') return 'disabled';
  if (normalized === 'qr_only') return 'qr_only';
  return 'normal';
}

function generateAttendanceQr(adminUserId) {
  try {
    if (!isAdminUser(adminUserId)) {
      return { success: false, message: 'Hanya admin yang dapat membuat QR absensi.' };
    }

    var now = new Date();
    var expiresAt = new Date(now.getTime() + (2 * 60 * 1000));
    var payloadObj = {
      type: 'attendance',
      iat: now.getTime(),
      exp: expiresAt.getTime(),
      nonce: Utilities.getUuid(),
      by: String(adminUserId)
    };

    var payload = Utilities.base64EncodeWebSafe(JSON.stringify(payloadObj));
    var signatureBytes = Utilities.computeHmacSha256Signature(payload, getQrSecret_());
    var signature = Utilities.base64EncodeWebSafe(signatureBytes);
    var token = payload + '.' + signature;
    var tz = getSS().getSpreadsheetTimeZone();

    return {
      success: true,
      token: token,
      expiresAt: expiresAt.getTime(),
      expiresText: Utilities.formatDate(expiresAt, tz, 'yyyy-MM-dd HH:mm:ss')
    };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

function validateAttendanceQrToken(token) {
  try {
    var raw = String(token || '');
    var parts = raw.split('.');
    if (parts.length !== 2) {
      return { valid: false, message: 'Format QR tidak valid.' };
    }

    var payload = parts[0];
    var signature = parts[1];
    var expectedBytes = Utilities.computeHmacSha256Signature(payload, getQrSecret_());
    var expectedSignature = Utilities.base64EncodeWebSafe(expectedBytes);
    if (signature !== expectedSignature) {
      return { valid: false, message: 'Tanda tangan QR tidak valid.' };
    }

    var json = Utilities.newBlob(Utilities.base64DecodeWebSafe(payload)).getDataAsString();
    var data = JSON.parse(json || '{}');
    if (data.type !== 'attendance') {
      return { valid: false, message: 'Jenis QR tidak dikenali.' };
    }

    var nowTs = Date.now();
    if (!data.exp || nowTs > Number(data.exp)) {
      return { valid: false, message: 'QR sudah kedaluwarsa. Minta QR terbaru dari admin.' };
    }

    return { valid: true, payload: data };
  } catch (e) {
    return { valid: false, message: 'QR tidak bisa diproses.' };
  }
}

function getQrSecret_() {
  var props = PropertiesService.getScriptProperties();
  var key = 'ATTENDANCE_QR_SECRET';
  var secret = props.getProperty(key);
  if (!secret) {
    secret = Utilities.getUuid() + '_' + Utilities.getUuid();
    props.setProperty(key, secret);
  }
  return secret;
}

function isAdminUser(userId) {
  var users = getSheetData('Users');
  for (var i = 1; i < users.length; i++) {
    if (String(users[i][0]) == String(userId)) {
      return String(users[i][4] || '').toLowerCase() === 'admin';
    }
  }
  return false;
}
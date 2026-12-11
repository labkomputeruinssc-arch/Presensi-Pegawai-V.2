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

function doGet(e) {
  if (e && e.parameter && String(e.parameter.ping || '') === '1') {
    return jsonApiResponse_({ ok: true, service: 'presensi-v2-api', time: new Date().toISOString() });
  }
  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle('Presensi Mobile Pro v2')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * HTTP JSON API untuk Frontend Standalone (Vercel / Netlify)
 * Menerima POST text/plain berisi JSON: { "action": "namaFungsi", "args": [...] }
 */
function doPost(e) {
  try {
    var rawBody = (e && e.postData && e.postData.contents) ? String(e.postData.contents) : '{}';
    var payload = JSON.parse(rawBody || '{}');
    var action = String(payload.action || '').trim();
    var args = Array.isArray(payload.args) ? payload.args : [];

    var apiHandlers = {
      checkLogin: checkLogin,
      getLoginBranding: getLoginBranding,
      submitAttendance: submitAttendance,
      submitAttendanceByQr: submitAttendanceByQr,
      submitKioskAttendanceByQr: submitKioskAttendanceByQr,
      submitKioskAttendanceByCredentials: submitKioskAttendanceByCredentials,
      verifyAdminPassword: verifyAdminPassword,
      submitPermit: submitPermit,
      updatePermitStatus: updatePermitStatus,
      addUser: addUser,
      editUser: editUser,
      deleteUser: deleteUser,
      getDashboardData: getDashboardData,
      getHomeData: getHomeData,
      getHomeDataLite: getHomeDataLite,
      updateOfficeSettings: updateOfficeSettings,
      updateLetterheadSettings: updateLetterheadSettings,
      updateWorkShiftSettings: updateWorkShiftSettings,
      getMonthlyAttendanceReport: getMonthlyAttendanceReport,
      getSettings: getSettings,
      getOfficeLocation: getOfficeLocation,
      getUsers: getUsers,
      getAttendanceLog: getAttendanceLog,
      getAttendanceLogPaged: getAttendanceLogPaged,
      getPermitsPaged: getPermitsPaged,
      getServerTime: getServerTime,
      generateAttendanceQr: generateAttendanceQr,
      generateEmployeeQr: generateEmployeeQr,
      getSettingsPanelData: getSettingsPanelData,
      getAdminPanelData: getAdminPanelData
    };

    if (!action || typeof apiHandlers[action] !== 'function') {
      return jsonApiResponse_({ ok: false, error: 'Action API tidak dikenali: ' + action });
    }

    var result = apiHandlers[action].apply(null, args);
    return jsonApiResponse_({ ok: true, result: result });
  } catch (err) {
    return jsonApiResponse_({ ok: false, error: err && err.message ? err.message : String(err) });
  }
}

function jsonApiResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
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
    var bypassGps = options.bypassGps === true;
    var source = String(options.source || 'selfie');
    const settings = getSettings();
    const officePoints = getOfficePointsFromSettings(settings);

    if (bypassGps) {
      if ((!lat && !lng) && officePoints.length) {
        lat = officePoints[0].lat;
        lng = officePoints[0].lng;
      }
    } else {
      const nearestOffice = getNearestOfficePoint(lat, lng, officePoints);
      if (!nearestOffice.point || nearestOffice.dist > nearestOffice.point.rad) {
        return { success: false, message: "Gagal! Anda berada di luar radius kantor (" + Math.round(nearestOffice.dist || 0) + "m)." };
      }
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

      const dayInfo = getDayScheduleInfo(today, settings);
      const blockHolidayAttendance = String(settings.block_holiday_attendance || '0') === '1';
      if (!dayInfo.isWorkingDay && blockHolidayAttendance) {
        return { success: false, message: 'Absensi ditutup hari ini: ' + dayInfo.reason };
      }

      const shiftMeta = resolveShiftMeta(now, settings, userShiftName);
      var attendanceStatus = buildAttendanceStatus(shiftMeta);
      if (!dayInfo.isWorkingDay) {
        attendanceStatus = dayInfo.isHoliday
          ? ('Hadir (Libur: ' + dayInfo.holidayName + ')')
          : ('Hadir (Hari Non-Aktif - ' + dayInfo.dayLabel + ')');
      }
      const attendanceShift = (shiftMeta.shift && shiftMeta.shift.name) ? shiftMeta.shift.name : '';

      // [0]id, [1]userId, [2]tgl, [3]jamIn, [4]jamOut, [5]lat, [6]lng, [7]latOut, [8]lngOut, [9]status, [10]photoIn, [11]photoOut, [12]shift
      sheet.appendRow([Utilities.getUuid(), userId, today, now, "", lat, lng, "", "", attendanceStatus, photoUrl, "", attendanceShift]);
      var successMessage = "Absen Masuk Berhasil!" + (shiftMeta.shift ? " " + shiftMeta.shift.name : "");
      if (!dayInfo.isWorkingDay) successMessage += ' (' + (dayInfo.isHoliday ? 'Hari Libur' : 'Hari Non-Aktif') + ')';
      if (source.indexOf('kiosk') === 0) {
        successMessage += ' (Kios)';
      } else if (!requireSelfie) {
        successMessage += ' (QR)';
      }

      return {
        success: true,
        message: successMessage,
        serverTime: now,
        serverDate: today,
        serverTs: nowDate.getTime(),
        shift: shiftMeta.shift ? shiftMeta.shift.name : '',
        lateMinutes: dayInfo.isWorkingDay ? (shiftMeta.lateMinutes || 0) : 0,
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

          // Troubleshooting: fitur lembur bisa dimatikan sementara via Settings[enable_overtime]=1/0.
          var overtimeEnabled = String(settings.enable_overtime || '0') === '1';
          var shiftName = String(data[i][12] || getUserAssignedShift(userId) || '').trim();
          var checkoutMeta = overtimeEnabled
            ? calculateCheckoutMeta(now, settings, shiftName)
            : {
              overtimeMinutes: 0,
              overtimeLabel: '',
              earlyLeaveMinutes: 0,
              earlyLeaveLabel: ''
            };
          var baseStatus = stripCheckoutNotes(String(data[i][9] || 'Hadir'));
          var statusNotes = [];
          if (overtimeEnabled && checkoutMeta.overtimeMinutes > 0) {
            var overtimeShiftText = checkoutMeta.shiftName ? ' (' + checkoutMeta.shiftName + ')' : '';
            statusNotes.push('Lembur ' + checkoutMeta.overtimeMinutes + ' menit' + overtimeShiftText);
          }
          var statusWithCheckoutNote = statusNotes.length
            ? (baseStatus + ' | ' + statusNotes.join(' | '))
            : baseStatus;
          
          sheet.getRange(i + 1, 5).setValue(now); // Jam Keluar
          sheet.getRange(i + 1, 8).setValue(lat); // Lat Out
          sheet.getRange(i + 1, 9).setValue(lng); // Lng Out
          sheet.getRange(i + 1, 10).setValue(statusWithCheckoutNote); // Status hadir + catatan checkout
          sheet.getRange(i + 1, 12).setValue(photoUrl); // Foto Keluar di kolom terpisah
          sheet.getRange(i + 1, 14).setValue(overtimeEnabled ? (checkoutMeta.overtimeMinutes || 0) : 0); // Menit lembur
          sheet.getRange(i + 1, 15).setValue(overtimeEnabled ? (checkoutMeta.overtimeLabel || '') : ''); // Label lembur
          sheet.getRange(i + 1, 16).setValue(0); // Menit pulang cepat dimatikan
          sheet.getRange(i + 1, 17).setValue(''); // Label pulang cepat dimatikan

          var outMessage = 'Absen Keluar Berhasil!';
          if (overtimeEnabled && checkoutMeta.overtimeMinutes > 0) {
            outMessage += ' Lembur ' + checkoutMeta.overtimeMinutes + ' menit' + (checkoutMeta.shiftName ? ' (' + checkoutMeta.shiftName + ')' : '') + '.';
          }
          if (source.indexOf('kiosk') === 0) {
            outMessage += ' (Kios)';
          } else if (!requireSelfie) {
            outMessage += ' (QR)';
          }
          return {
            success: true,
            message: outMessage,
            serverTime: now,
            serverDate: today,
            serverTs: nowDate.getTime(),
            overtimeMinutes: checkoutMeta.overtimeMinutes || 0,
            overtimeLabel: checkoutMeta.overtimeLabel || '',
            earlyLeaveMinutes: checkoutMeta.earlyLeaveMinutes || 0,
            earlyLeaveLabel: checkoutMeta.earlyLeaveLabel || ''
          };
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
    const att = getSheetData('Attendance') || [];
    const permits = getSheetData('Permits') || [];
    const users = getSheetData('Users') || [];
    const settings = getSettings();
    const tz = getSS().getSpreadsheetTimeZone();
    const today = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd");

    var safeUsers = users.slice(1);
    var safeAttendance = att.slice(1);
    var safePermits = permits.slice(1);

    // Batasi payload dashboard agar google.script.run tidak mengembalikan null saat data terlalu besar.
    var dashboardAttendance = safeAttendance.slice(-300);
    var allAttendanceRows = dashboardAttendance.map(function(r) {
      try {
        var row = normalizeAttendanceRow(Array.isArray(r) ? r : []);
        var found = safeUsers.find(function(u) { return u && u[0] == row[1]; });
        var userName = found ? found[1] : "Anonim";
        var lat = row[5] || 0;
        var lng = row[6] || 0;
        var mapsUrl = 'https://www.google.com/maps?q=' + lat + ',' + lng;
        return row.concat([mapsUrl, userName]);
      } catch (innerErr) {
        return ["", "", "", "", "", 0, 0, "", "", "Data absensi rusak", "", "", "", 'https://www.google.com/maps?q=0,0', 'Anonim'];
      }
    }).reverse();

    const res = {
      currentUserMode: getUserAttendanceMode(userId),
      stats: {
        totalPegawai: safeUsers.length,
        absenHariIni: safeAttendance.filter(function(r) { return r && r[2] == today; }).length,
        izinPending: safePermits.filter(function(r) { return r && r[5] == "Menunggu"; }).length
      },
      history: safeAttendance.filter(function(r) { return r && r[1] == userId; }).slice(-10).reverse(),
      userPermits: safePermits.filter(function(r) { return r && r[1] == userId; }).slice(-10).reverse(),
      allPermits: safePermits.slice().reverse(),
      allAttendance: allAttendanceRows,
      allUsers: safeUsers,
      settings: settings
    };
    return res;
  } catch (e) {
    return { error: e.toString() };
  }
}

function getHomeData(userId, role) {
  try {
    var settings = getSettings() || {};
    var history = getRecentUserAttendanceRows_(userId, 10, 800);

    return {
      success: true,
      currentUserMode: getUserAttendanceMode(userId),
      history: history,
      settings: settings
    };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

function getHomeDataLite(userId) {
  try {
    var settings = getSettings() || {};
    return {
      success: true,
      currentUserMode: getUserAttendanceMode(userId),
      history: getRecentUserAttendanceRows_(userId, 8, 500),
      settings: settings
    };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

function getRecentUserAttendanceRows_(userId, limit, lookbackRows) {
  var sheet = getSS().getSheetByName('Attendance');
  if (!sheet) return [];

  var maxItems = parseInt(limit, 10) || 10;
  if (maxItems < 1) maxItems = 1;

  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];

  var rowLookback = parseInt(lookbackRows, 10) || 600;
  if (rowLookback < 50) rowLookback = 50;

  var startRow = Math.max(2, lastRow - rowLookback + 1);
  var numRows = lastRow - startRow + 1;
  var numCols = Math.max(sheet.getLastColumn(), 13);
  var tz = getSS().getSpreadsheetTimeZone();
  var values = sheet.getRange(startRow, 1, numRows, numCols).getValues();

  var collected = [];
  for (var i = values.length - 1; i >= 0; i--) {
    var row = values[i];
    if (String(row[1]) != String(userId)) continue;

    var serialized = row.map(function(cell) {
      if (cell instanceof Date) {
        if (cell.getFullYear() === 1899) {
          return Utilities.formatDate(cell, tz, 'HH:mm:ss');
        }
        return Utilities.formatDate(cell, tz, 'yyyy-MM-dd');
      }
      return cell;
    });

    collected.push(normalizeAttendanceRow(serialized));
    if (collected.length >= maxItems) break;
  }

  return collected;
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
    var currentSettings = getSettings() || {};
    var logoUrl = String(payload.logoUrl || '').trim();

    if (payload.logoFileData && payload.logoFileName) {
      logoUrl = saveFileToDrive(payload.logoFileData, 'KopLogo_' + Date.now() + '_' + payload.logoFileName);
    }

    if (!logoUrl) {
      logoUrl = String(currentSettings.kop_logo_url || '').trim();
    }

    logoUrl = normalizeDriveImageUrl(logoUrl);

    updateSettingsValues({
      kop_nama_instansi: payload.namaInstansi || '',
      kop_nama_unit: payload.namaUnit || '',
      kop_alamat: payload.alamat || '',
      kop_kota: payload.kota || '',
      kop_kontak: payload.kontak || '',
      kop_logo_url: logoUrl
    });

    return {
      success: true,
      message: "Identitas kop surat berhasil disimpan!",
      logoUrl: logoUrl,
      logoDataUrl: resolveLogoForReport(logoUrl)
    };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

function updateWorkShiftSettings(payload) {
  try {
    var shifts = sanitizeShiftData(payload.shifts || []);
    var enableOvertime = payload.enableOvertime === true || String(payload.enableOvertime) === '1';
    var overtimeMinMinutes = parseInt(payload.overtimeMinMinutes, 10) || 0;
    var activeDays = sanitizeActiveDays(payload.activeDays);
    var holidays = sanitizeHolidays(payload.holidays || []);
    var blockHolidayAttendance = payload.blockHolidayAttendance === true || String(payload.blockHolidayAttendance) === '1';

    updateSettingsValues({
      work_start: payload.workStart || '',
      work_end: payload.workEnd || '',
      work_tolerance: parseInt(payload.tolerance, 10) || 0,
      break_start: payload.breakStart || '',
      break_end: payload.breakEnd || '',
      shift_data: JSON.stringify(shifts),
      active_days: JSON.stringify(activeDays),
      holidays: JSON.stringify(holidays),
      block_holiday_attendance: blockHolidayAttendance ? '1' : '0',
      qr_attendance_enabled: payload.qrAttendanceEnabled ? '1' : '0',
      enable_overtime: enableOvertime ? '1' : '0',
      overtime_min_minutes: overtimeMinMinutes,
      early_leave_min_minutes: 0
    });

    return { success: true, message: 'Jam kerja, hari aktif, hari libur, shift, dan lembur berhasil disimpan!' };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

function getMonthlyAttendanceReport(month, shiftFilter) {
  try {
    if (!month) {
      return { success: false, message: 'Bulan laporan wajib dipilih.' };
    }

    var normalizedShiftFilter = String(shiftFilter || '').trim().toLowerCase();
    var att = getSheetData('Attendance').slice(1);
    var users = getSheetData('Users').slice(1);
    var permits = getSheetData('Permits').slice(1);
    var settings = getSettings();
    var userMap = {};
    var summaryMap = {};
    var summaryOrder = [];

    function ensureSummaryEntry(userId, fallbackNama, fallbackJabatan, fallbackShift) {
      var key = String(userId || '').trim() || ('unknown_' + String(fallbackNama || 'anonim').toLowerCase());
      if (!summaryMap[key]) {
        summaryMap[key] = {
          userId: String(userId || ''),
          nama: fallbackNama || 'Anonim',
          jabatan: fallbackJabatan || '-',
          shift: fallbackShift || '-',
          totalHadir: 0,
          tepatWaktu: 0,
          totalTelat: 0,
          totalMenitTelat: 0,
          totalSakit: 0,
          totalIzin: 0,
          totalCuti: 0,
          totalLemburMenit: 0,
          totalLemburLabel: '-'
        };
        summaryOrder.push(key);
      }
      return summaryMap[key];
    }

    users.forEach(function(user) {
      var uid = String(user[0] || '');
      var nama = user[1] || 'Anonim';
      var jabatan = user[2] || '-';
      var assignedShift = String(user[6] || '').trim();
      userMap[uid] = {
        nama: nama,
        jabatan: jabatan,
        shift: assignedShift
      };
      if (!normalizedShiftFilter || assignedShift.toLowerCase() === normalizedShiftFilter) {
        ensureSummaryEntry(uid, nama, jabatan, assignedShift || '-');
      }
    });

    var rows = [];
    att.forEach(function(rawRow) {
      if (!rawRow || !rawRow[2] || String(rawRow[2]).indexOf(month) !== 0) return;

      var row = normalizeAttendanceRow(rawRow);
      var status = String(row[9] || 'Hadir');
      var rowShift = String(row[12] || extractShiftFromStatus(status) || '').trim();
      if (normalizedShiftFilter && rowShift.toLowerCase() !== normalizedShiftFilter) return;

      var uid = String(row[1] || '');
      var found = userMap[uid] || { nama: 'Anonim', jabatan: '-', shift: '' };
      var lateMinutes = extractLateMinutesFromStatus(status);
      var isLate = lateMinutes > 0 || /^telat\b/i.test(status.trim());
      var overtimeMinutes = parseInt(row[13], 10) || 0;
      var overtimeLabel = String(row[14] || formatMinutesAsDuration(overtimeMinutes) || '');

      rows.push({
        no: rows.length + 1,
        tanggal: row[2] || '-',
        nama: found.nama,
        jabatan: found.jabatan,
        jamMasuk: row[3] || '-',
        jamKeluar: row[4] || '-',
        shift: rowShift || '-',
        status: status,
        telatMenit: lateMinutes,
        lemburMenit: overtimeMinutes,
        lemburLabel: overtimeLabel || '-'
      });

      var entry = ensureSummaryEntry(uid, found.nama, found.jabatan, found.shift || rowShift || '-');
      entry.totalHadir += 1;
      if (isLate) {
        entry.totalTelat += 1;
        entry.totalMenitTelat += lateMinutes;
      } else {
        entry.tepatWaktu += 1;
      }
      entry.totalLemburMenit += overtimeMinutes;
    });

    var permitRows = [];
    permits.forEach(function(pRow) {
      if (!pRow || !pRow[2] || String(pRow[2]).indexOf(month) !== 0) return;
      var uid = String(pRow[1] || '');
      var found = userMap[uid] || { nama: 'Anonim', jabatan: '-', shift: '' };
      if (normalizedShiftFilter && String(found.shift || '').trim().toLowerCase() !== normalizedShiftFilter) return;

      var jenis = String(pRow[3] || '-').trim();
      var alasan = String(pRow[4] || '-').trim();
      var approvalStatus = String(pRow[5] || 'Menunggu').trim();
      var lampiran = String(pRow[6] || '').trim();

      permitRows.push({
        no: permitRows.length + 1,
        tanggal: String(pRow[2] || '-'),
        nama: found.nama,
        jabatan: found.jabatan,
        jenis: jenis,
        alasan: alasan,
        status: approvalStatus,
        lampiran: lampiran
      });

      if (approvalStatus.toLowerCase() === 'disetujui') {
        var entry = ensureSummaryEntry(uid, found.nama, found.jabatan, found.shift || '-');
        var jenisLower = jenis.toLowerCase();
        if (jenisLower.indexOf('sakit') >= 0) {
          entry.totalSakit += 1;
        } else if (jenisLower.indexOf('cuti') >= 0) {
          entry.totalCuti += 1;
        } else {
          entry.totalIzin += 1;
        }
      }
    });

    var totals = {
      totalPegawai: 0,
      totalHadir: 0,
      tepatWaktu: 0,
      totalTelat: 0,
      totalMenitTelat: 0,
      totalSakit: 0,
      totalIzin: 0,
      totalCuti: 0,
      totalLemburMenit: 0,
      totalLemburLabel: '-'
    };

    var summary = summaryOrder.map(function(key, idx) {
      var item = summaryMap[key];
      item.no = idx + 1;
      item.totalLemburLabel = formatMinutesAsDuration(item.totalLemburMenit) || '-';

      totals.totalPegawai += 1;
      totals.totalHadir += item.totalHadir;
      totals.tepatWaktu += item.tepatWaktu;
      totals.totalTelat += item.totalTelat;
      totals.totalMenitTelat += item.totalMenitTelat;
      totals.totalSakit += item.totalSakit;
      totals.totalIzin += item.totalIzin;
      totals.totalCuti += item.totalCuti;
      totals.totalLemburMenit += item.totalLemburMenit;

      return item;
    });

    totals.totalLemburLabel = formatMinutesAsDuration(totals.totalLemburMenit) || '-';

    return {
      success: true,
      month: month,
      shiftFilter: String(shiftFilter || '').trim(),
      letterhead: {
        namaInstansi: settings.kop_nama_instansi || '',
        namaUnit: settings.kop_nama_unit || '',
        alamat: settings.kop_alamat || '',
        kota: settings.kop_kota || '',
        kontak: settings.kop_kontak || '',
        logoUrl: resolveLogoForReport(settings.kop_logo_url || '')
      },
      office: {
        lat: settings.office_lat || '',
        lng: settings.office_lng || '',
        radius: settings.radius || '',
        points: getOfficePointsFromSettings(settings)
      },
      summary: summary,
      totals: totals,
      schedule: getMonthlyWorkingDayStats(month, settings),
      rows: rows,
      permits: permitRows,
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
  return 'https://drive.google.com/uc?export=view&id=' + file.getId();
}

function normalizeDriveImageUrl(urlText) {
  var url = String(urlText || '').trim();
  if (!url) return '';

  var idMatch = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (!idMatch) {
    idMatch = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  }
  if (!idMatch) {
    idMatch = url.match(/\/uc\?.*id=([a-zA-Z0-9_-]+)/);
  }

  if (!idMatch || !idMatch[1]) return url;
  return 'https://drive.google.com/uc?export=view&id=' + idMatch[1];
}

function extractDriveFileIdFromUrl(urlText) {
  var url = String(urlText || '').trim();
  if (!url) return '';

  var idMatch = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (!idMatch) {
    idMatch = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  }
  if (!idMatch) {
    idMatch = url.match(/\/uc\?.*id=([a-zA-Z0-9_-]+)/);
  }

  return (idMatch && idMatch[1]) ? idMatch[1] : '';
}

function resolveLogoForReport(urlText) {
  var normalized = normalizeDriveImageUrl(urlText);
  if (!normalized) return '';

  var fileId = extractDriveFileIdFromUrl(normalized);
  if (!fileId) return normalized;

  try {
    var file = DriveApp.getFileById(fileId);
    var blob = file.getBlob();
    var contentType = String(blob.getContentType() || '');
    if (contentType.indexOf('image/') !== 0) {
      return normalized;
    }

    var bytes = blob.getBytes();
    var b64 = Utilities.base64Encode(bytes);
    return 'data:' + contentType + ';base64,' + b64;
  } catch (e) {
    return normalized;
  }
}

function getLoginBranding() {
  try {
    var settings = getSettings() || {};
    var rawLogoUrl = String(settings.kop_logo_url || '').trim();
    return {
      success: true,
      kop_nama_instansi: String(settings.kop_nama_instansi || '').trim(),
      kop_nama_unit: String(settings.kop_nama_unit || '').trim(),
      kop_alamat: String(settings.kop_alamat || '').trim(),
      kop_kota: String(settings.kop_kota || '').trim(),
      kop_kontak: String(settings.kop_kontak || '').trim(),
      kop_logo_url: rawLogoUrl,
      kop_logo_data_url: resolveLogoForReport(rawLogoUrl)
    };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

function getSettings() {
  var sheet = getSS().getSheetByName('Settings');
  if (!sheet) return {};

  var lastRow = sheet.getLastRow();
  if (lastRow < 1) return {};

  // Ambil hanya kolom key-value yang terpakai agar endpoint ringan.
  var data = sheet.getRange(1, 1, lastRow, 2).getValues();
  var tz = getSS().getSpreadsheetTimeZone();
  var settings = {};
  data.forEach(function(row) {
    var key = String(row[0] || '').trim().toLowerCase();
    if (!key) return;

    var value = row[1];
    if (value instanceof Date) {
      if (value.getFullYear() === 1899) {
        value = Utilities.formatDate(value, tz, 'HH:mm:ss');
      } else {
        value = Utilities.formatDate(value, tz, 'yyyy-MM-dd');
      }
    }

    settings[key] = value;
  });

  // Kompatibilitas typo lama di sheet: work_tolerace -> work_tolerance.
  if ((settings.work_tolerance === undefined || settings.work_tolerance === '') && settings.work_tolerace !== undefined) {
    settings.work_tolerance = settings.work_tolerace;
  }

  return settings;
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

function sanitizeActiveDays(days) {
  var list = Array.isArray(days) ? days : [];
  var seen = {};
  var cleaned = [];
  list.forEach(function(d) {
    var num = parseInt(d, 10);
    if (!isNaN(num) && num >= 0 && num <= 6 && !seen[num]) {
      seen[num] = true;
      cleaned.push(num);
    }
  });
  cleaned.sort(function(a, b) { return a - b; });
  return cleaned;
}

function getActiveDaysFromSettings(settings) {
  if (!settings || settings.active_days === undefined || settings.active_days === null || settings.active_days === '') {
    // Backward-compatible: jika belum diatur, semua hari dianggap aktif.
    return [0, 1, 2, 3, 4, 5, 6];
  }
  try {
    var parsed = JSON.parse(settings.active_days);
    return sanitizeActiveDays(parsed);
  } catch (e) {
    return [0, 1, 2, 3, 4, 5, 6];
  }
}

function sanitizeHolidays(holidays) {
  var seen = {};
  var cleaned = [];
  (holidays || []).forEach(function(item) {
    var dateStr = String((item && item.date) || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || seen[dateStr]) return;
    seen[dateStr] = true;
    cleaned.push({
      date: dateStr,
      name: String((item && item.name) || 'Hari Libur').trim() || 'Hari Libur'
    });
  });
  cleaned.sort(function(a, b) {
    return a.date.localeCompare(b.date);
  });
  return cleaned;
}

function getHolidaysFromSettings(settings) {
  if (!settings || !settings.holidays) return [];
  try {
    return sanitizeHolidays(JSON.parse(settings.holidays) || []);
  } catch (e) {
    return [];
  }
}

function getDayScheduleInfo(dateStr, settings) {
  var dayLabels = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  var parts = String(dateStr || '').split('-');
  var dt = (parts.length === 3)
    ? new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10))
    : new Date();
  var dayOfWeek = dt.getDay();
  var dayLabel = dayLabels[dayOfWeek] || '';

  var holidays = getHolidaysFromSettings(settings);
  var foundHoliday = holidays.find(function(h) { return h.date === dateStr; }) || null;
  if (foundHoliday) {
    return {
      isWorkingDay: false,
      isHoliday: true,
      isNonWorkingDay: false,
      holidayName: foundHoliday.name,
      dayOfWeek: dayOfWeek,
      dayLabel: dayLabel,
      reason: 'Hari libur (' + foundHoliday.name + ').'
    };
  }

  var activeDays = getActiveDaysFromSettings(settings);
  if (activeDays.indexOf(dayOfWeek) === -1) {
    return {
      isWorkingDay: false,
      isHoliday: false,
      isNonWorkingDay: true,
      holidayName: '',
      dayOfWeek: dayOfWeek,
      dayLabel: dayLabel,
      reason: 'Hari ' + dayLabel + ' bukan hari kerja aktif.'
    };
  }

  return {
    isWorkingDay: true,
    isHoliday: false,
    isNonWorkingDay: false,
    holidayName: '',
    dayOfWeek: dayOfWeek,
    dayLabel: dayLabel,
    reason: ''
  };
}

function getMonthlyWorkingDayStats(month, settings) {
  var parts = String(month || '').split('-');
  if (parts.length !== 2) {
    return { workingDays: 0, holidayDays: 0, activeDays: getActiveDaysFromSettings(settings) };
  }
  var year = parseInt(parts[0], 10);
  var monthIndex = parseInt(parts[1], 10) - 1;
  var daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  var activeDays = getActiveDaysFromSettings(settings);
  var holidays = getHolidaysFromSettings(settings);
  var holidayMap = {};
  holidays.forEach(function(h) { holidayMap[h.date] = h.name; });

  var workingDays = 0;
  var holidayDays = 0;
  for (var d = 1; d <= daysInMonth; d++) {
    var dateStr = year + '-' + String(monthIndex + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
    var dow = new Date(year, monthIndex, d).getDay();
    if (holidayMap[dateStr]) {
      holidayDays += 1;
    } else if (activeDays.indexOf(dow) !== -1) {
      workingDays += 1;
    }
  }

  return {
    workingDays: workingDays,
    holidayDays: holidayDays,
    activeDays: activeDays
  };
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

function getAttendanceLogPaged(params) {
  try {
    params = params || {};
    var page = parseInt(params.page, 10) || 1;
    var pageSize = parseInt(params.pageSize, 10) || 30;
    if (page < 1) page = 1;
    if (pageSize < 1) pageSize = 30;
    if (pageSize > 100) pageSize = 100;

    var monthFilter = String(params.month || '').trim(); // yyyy-MM
    var dateFilter = String(params.date || '').trim();   // yyyy-MM-dd
    var shiftFilter = String(params.shift || '').trim().toLowerCase();
    var userFilter = String(params.userId || '').trim();

    var att = getSheetData('Attendance');
    var users = getSheetData('Users');

    var userMap = {};
    users.slice(1).forEach(function(u) {
      userMap[String(u[0])] = u[1] || 'Anonim';
    });

    var filteredRows = att.slice(1).map(function(r) {
      var row = normalizeAttendanceRow(r);
      var status = String(row[9] || 'Hadir');
      var shiftName = String(row[12] || extractShiftFromStatus(status) || '').trim();
      return {
        row: row,
        date: String(row[2] || ''),
        shift: shiftName,
        shiftKey: shiftName.toLowerCase(),
        userName: userMap[String(row[1])] || 'Anonim'
      };
    }).filter(function(item) {
      if (userFilter && String(item.row[1]) !== userFilter) return false;
      if (!item.date) return false;
      if (dateFilter && item.date !== dateFilter) return false;
      if (!dateFilter && monthFilter && item.date.indexOf(monthFilter) !== 0) return false;
      if (shiftFilter && item.shiftKey !== shiftFilter) return false;
      return true;
    });

    var shiftCountMap = {};
    filteredRows.forEach(function(item) {
      if (!item.shift) return;
      var key = item.shiftKey;
      if (!shiftCountMap[key]) {
        shiftCountMap[key] = { name: item.shift, count: 0 };
      }
      shiftCountMap[key].count += 1;
    });

    var shiftOptions = Object.keys(shiftCountMap).map(function(key) {
      return shiftCountMap[key];
    }).sort(function(a, b) {
      return String(a.name).localeCompare(String(b.name));
    });

    filteredRows.reverse();
    var total = filteredRows.length;
    var totalPages = Math.max(1, Math.ceil(total / pageSize));
    if (page > totalPages) page = totalPages;

    var startIndex = (page - 1) * pageSize;
    var endIndex = startIndex + pageSize;
    var pageRows = filteredRows.slice(startIndex, endIndex).map(function(item) {
      var row = item.row;
      var mapsUrl = 'https://www.google.com/maps?q=' + (row[5] || 0) + ',' + (row[6] || 0);
      return row.concat([mapsUrl, item.userName]);
    });

    return {
      success: true,
      rows: pageRows,
      total: total,
      page: page,
      pageSize: pageSize,
      totalPages: totalPages,
      shiftOptions: shiftOptions
    };
  } catch (e) {
    return { success: false, message: e.toString(), rows: [], total: 0, page: 1, pageSize: 30, totalPages: 1, shiftOptions: [] };
  }
}

function getPermitsPaged(params) {
  try {
    params = params || {};
    var page = parseInt(params.page, 10) || 1;
    var pageSize = parseInt(params.pageSize, 10) || 6;
    var monthFilter = String(params.month || '').trim(); // yyyy-MM

    if (page < 1) page = 1;
    if (pageSize < 1) pageSize = 6;
    if (pageSize > 100) pageSize = 100;

    var permits = getSheetData('Permits') || [];
    var users = getSheetData('Users') || [];

    var userMap = {};
    users.slice(1).forEach(function(u) {
      userMap[String(u[0])] = u[1] || 'Anonim';
    });

    var filtered = permits.slice(1).filter(function(row) {
      var dateText = String((row && row[2]) || '');
      if (!monthFilter) return true;
      return dateText.indexOf(monthFilter) === 0;
    });

    filtered.reverse();

    var total = filtered.length;
    var pendingCount = filtered.filter(function(row) { return row && row[5] === 'Menunggu'; }).length;
    var processedCount = total - pendingCount;
    var totalPages = Math.max(1, Math.ceil(total / pageSize));
    if (page > totalPages) page = totalPages;

    var startIndex = (page - 1) * pageSize;
    var rows = filtered.slice(startIndex, startIndex + pageSize);

    return {
      success: true,
      rows: rows,
      userMap: userMap,
      total: total,
      pendingCount: pendingCount,
      processedCount: processedCount,
      page: page,
      pageSize: pageSize,
      totalPages: totalPages
    };
  } catch (e) {
    return {
      success: false,
      message: e.toString(),
      rows: [],
      userMap: {},
      total: 0,
      pendingCount: 0,
      processedCount: 0,
      page: 1,
      pageSize: 6,
      totalPages: 1
    };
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
  if (cloned[13] === undefined || cloned[13] === '') {
    var parsedOvertime = extractOvertimeFromStatus(cloned[9]);
    cloned[13] = parsedOvertime.minutes;
    if (cloned[14] === undefined || cloned[14] === '') {
      cloned[14] = parsedOvertime.label;
    }
  }
  if (cloned[15] === undefined || cloned[15] === '') {
    var parsedEarlyLeave = extractEarlyLeaveFromStatus(cloned[9]);
    cloned[15] = parsedEarlyLeave.minutes;
    if (cloned[16] === undefined || cloned[16] === '') {
      cloned[16] = parsedEarlyLeave.label;
    }
  }
  return cloned;
}

function extractShiftFromStatus(status) {
  var text = String(status || '');
  var match = text.match(/\(([^)]+)\)/);
  return match ? String(match[1]).trim() : '';
}

function extractLateMinutesFromStatus(status) {
  var text = String(status || '');
  var matchJam = text.match(/telat\s+(\d+)\s*jam(?:\s+(\d+)\s*menit)?/i);
  if (matchJam) {
    var jam = parseInt(matchJam[1], 10) || 0;
    var menit = parseInt(matchJam[2], 10) || 0;
    return (jam * 60) + menit;
  }

  var matchMenit = text.match(/telat\s+(\d+)\s*menit/i);
  if (matchMenit) {
    return parseInt(matchMenit[1], 10) || 0;
  }

  return 0;
}

function extractOvertimeFromStatus(status) {
  var text = String(status || '');
  var result = { minutes: 0, label: '' };
  var matchJam = text.match(/lembur\s+(\d+)\s*jam(?:\s+(\d+)\s*menit)?/i);
  if (matchJam) {
    var jam = parseInt(matchJam[1], 10) || 0;
    var menit = parseInt(matchJam[2], 10) || 0;
    var total = (jam * 60) + menit;
    result.minutes = total;
    result.label = formatMinutesAsDuration(total);
    return result;
  }

  var matchMenit = text.match(/lembur\s+(\d+)\s*menit/i);
  if (matchMenit) {
    var onlyMin = parseInt(matchMenit[1], 10) || 0;
    result.minutes = onlyMin;
    result.label = formatMinutesAsDuration(onlyMin);
  }

  return result;
}

function extractEarlyLeaveFromStatus(status) {
  var text = String(status || '');
  var result = { minutes: 0, label: '' };
  var matchJam = text.match(/pulang\s+cepat\s+(\d+)\s*jam(?:\s+(\d+)\s*menit)?/i);
  if (matchJam) {
    var jam = parseInt(matchJam[1], 10) || 0;
    var menit = parseInt(matchJam[2], 10) || 0;
    var total = (jam * 60) + menit;
    result.minutes = total;
    result.label = formatMinutesAsDuration(total);
    return result;
  }

  var matchMenit = text.match(/pulang\s+cepat\s+(\d+)\s*menit/i);
  if (matchMenit) {
    var onlyMin = parseInt(matchMenit[1], 10) || 0;
    result.minutes = onlyMin;
    result.label = formatMinutesAsDuration(onlyMin);
  }

  return result;
}

function calculateCheckoutMeta(nowTime, settings, shiftName) {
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
    return {
      overtimeMinutes: 0,
      overtimeLabel: '',
      earlyLeaveMinutes: 0,
      earlyLeaveLabel: ''
    };
  }

  var selectedShift = null;
  if (shiftName) {
    var normalized = String(shiftName).trim().toLowerCase();
    selectedShift = shifts.find(function(shift) {
      return String(shift.name || '').trim().toLowerCase() === normalized;
    }) || null;
  }

  if (!selectedShift) {
    selectedShift = shifts[0];
  }

  var nowMinutes = parseTimeToMinutes(nowTime);
  var outMinutes = parseTimeToMinutes(selectedShift.out);
  var signedDiff = ((nowMinutes - outMinutes + 720) % 1440) - 720;
  var overtimeMinutes = signedDiff > 0 ? signedDiff : 0;
  var earlyLeaveMinutes = 0;

  // Bisa disimpan di Settings sebagai overtime_min_minutes (opsional)
  var minOvertime = parseInt(settings && settings.overtime_min_minutes, 10) || 0;
  if (overtimeMinutes < minOvertime) overtimeMinutes = 0;

  return {
    overtimeMinutes: overtimeMinutes,
    overtimeLabel: formatMinutesAsDuration(overtimeMinutes),
    earlyLeaveMinutes: earlyLeaveMinutes,
    earlyLeaveLabel: formatMinutesAsDuration(earlyLeaveMinutes),
    shiftName: String(selectedShift.name || '').trim()
  };
}

function stripCheckoutNotes(statusText) {
  return String(statusText || '')
    .replace(/\s*\|\s*Lembur\s+.*$/i, '')
    .replace(/\s*\|\s*Pulang\s+cepat\s+.*$/i, '')
    .trim();
}

function formatMinutesAsDuration(totalMinutes) {
  var total = parseInt(totalMinutes, 10) || 0;
  if (total <= 0) return '';

  var jam = Math.floor(total / 60);
  var menit = total % 60;
  if (jam > 0 && menit > 0) return jam + ' jam ' + menit + ' menit';
  if (jam > 0) return jam + ' jam';
  return menit + ' menit';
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

function findUserRowById_(userId) {
  var users = getSheetData('Users');
  for (var i = 1; i < users.length; i++) {
    if (String(users[i][0]) == String(userId)) {
      return {
        id: String(users[i][0]),
        nama: String(users[i][1] || 'Pegawai'),
        jabatan: String(users[i][2] || '-'),
        phone: String(users[i][3] || ''),
        role: String(users[i][4] || 'pegawai'),
        password: String(users[i][5] || ''),
        shift: String(users[i][6] || ''),
        attendanceMode: sanitizeAttendanceMode(users[i][7])
      };
    }
  }
  return null;
}

function generateEmployeeQr(adminUserId, targetUserId) {
  try {
    if (!isAdminUser(adminUserId)) {
      return { success: false, message: 'Hanya admin yang dapat membuat kartu QR pegawai.' };
    }
    var emp = findUserRowById_(targetUserId);
    if (!emp) {
      return { success: false, message: 'Data pegawai tidak ditemukan.' };
    }

    var payloadObj = {
      type: 'employee_kiosk',
      uid: String(emp.id)
    };
    var payload = Utilities.base64EncodeWebSafe(JSON.stringify(payloadObj));
    var signatureBytes = Utilities.computeHmacSha256Signature(payload, getQrSecret_());
    var signature = Utilities.base64EncodeWebSafe(signatureBytes);

    return {
      success: true,
      token: payload + '.' + signature,
      employee: {
        id: emp.id,
        nama: emp.nama,
        jabatan: emp.jabatan
      }
    };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

function validateEmployeeQrToken(token) {
  try {
    var raw = String(token || '').trim();
    var parts = raw.split('.');
    if (parts.length !== 2) {
      return { valid: false, message: 'Format kartu QR pegawai tidak valid.' };
    }

    var payload = parts[0];
    var signature = parts[1];
    var expectedBytes = Utilities.computeHmacSha256Signature(payload, getQrSecret_());
    var expectedSignature = Utilities.base64EncodeWebSafe(expectedBytes);
    if (signature !== expectedSignature) {
      return { valid: false, message: 'Kartu QR pegawai tidak valid atau tidak terdaftar.' };
    }

    var json = Utilities.newBlob(Utilities.base64DecodeWebSafe(payload)).getDataAsString();
    var data = JSON.parse(json || '{}');
    if (data.type !== 'employee_kiosk' || !data.uid) {
      return { valid: false, message: 'QR ini bukan kartu QR pegawai untuk Mode Kios.' };
    }

    return { valid: true, userId: String(data.uid) };
  } catch (e) {
    return { valid: false, message: 'Kartu QR tidak dapat diproses.' };
  }
}

function submitKioskAttendanceByQr(adminUserId, type, employeeQrToken) {
  try {
    if (!isAdminUser(adminUserId)) {
      return { success: false, message: 'Sesi admin kios tidak valid.' };
    }

    var attType = (String(type || '').toUpperCase() === 'OUT') ? 'OUT' : 'IN';
    var validation = validateEmployeeQrToken(employeeQrToken);
    if (!validation.valid) {
      return { success: false, message: validation.message };
    }

    var emp = findUserRowById_(validation.userId);
    if (!emp) {
      return { success: false, message: 'Pegawai dari kartu QR ini tidak ditemukan.' };
    }
    if (emp.attendanceMode === 'disabled') {
      return { success: false, message: 'Akses absensi untuk ' + emp.nama + ' sedang dinonaktifkan admin.' };
    }

    var settings = getSettings();
    var points = getOfficePointsFromSettings(settings);
    var primary = points[0] || { lat: 0, lng: 0 };

    var res = processAttendance(attType, primary.lat, primary.lng, emp.id, '', {
      requireSelfie: false,
      bypassGps: true,
      source: 'kiosk_qr'
    });
    res.employeeName = emp.nama;
    res.employeeJabatan = emp.jabatan;
    res.type = attType;
    return res;
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

function submitKioskAttendanceByCredentials(adminUserId, type, phone, password) {
  try {
    if (!isAdminUser(adminUserId)) {
      return { success: false, message: 'Sesi admin kios tidak valid.' };
    }

    var attType = (String(type || '').toUpperCase() === 'OUT') ? 'OUT' : 'IN';
    var cleanPhone = String(phone || '').trim();
    var cleanPass = String(password || '');
    if (!cleanPhone || !cleanPass) {
      return { success: false, message: 'Nomor HP dan Password wajib diisi.' };
    }

    var users = getSheetData('Users');
    var matched = null;
    for (var i = 1; i < users.length; i++) {
      if (String(users[i][3]).trim() === cleanPhone && String(users[i][5]) === cleanPass) {
        matched = {
          id: String(users[i][0]),
          nama: String(users[i][1] || 'Pegawai'),
          jabatan: String(users[i][2] || '-'),
          attendanceMode: sanitizeAttendanceMode(users[i][7])
        };
        break;
      }
    }

    if (!matched) {
      return { success: false, message: 'Nomor HP atau Password pegawai salah!' };
    }
    if (matched.attendanceMode === 'disabled') {
      return { success: false, message: 'Akses absensi untuk ' + matched.nama + ' sedang dinonaktifkan admin.' };
    }

    var settings = getSettings();
    var points = getOfficePointsFromSettings(settings);
    var primary = points[0] || { lat: 0, lng: 0 };

    var res = processAttendance(attType, primary.lat, primary.lng, matched.id, '', {
      requireSelfie: false,
      bypassGps: true,
      source: 'kiosk_pin'
    });
    res.employeeName = matched.nama;
    res.employeeJabatan = matched.jabatan;
    res.type = attType;
    return res;
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

function verifyAdminPassword(adminUserId, password) {
  try {
    var emp = findUserRowById_(adminUserId);
    if (!emp || emp.role.toLowerCase() !== 'admin') {
      return { success: false, message: 'Akun admin tidak valid.' };
    }
    if (String(emp.password) !== String(password || '')) {
      return { success: false, message: 'Password admin salah.' };
    }
    return { success: true };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

function countTodayAttendance_() {
  var sheet = getSS().getSheetByName('Attendance');
  if (!sheet) return 0;
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return 0;

  var tz = getSS().getSpreadsheetTimeZone();
  var today = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
  var values = sheet.getRange(2, 3, lastRow - 1, 1).getValues();
  var count = 0;

  for (var i = 0; i < values.length; i++) {
    var cell = values[i][0];
    var dateText = cell instanceof Date
      ? Utilities.formatDate(cell, tz, 'yyyy-MM-dd')
      : String(cell || '');
    if (dateText === today) count++;
  }

  return count;
}

function countPendingPermits_() {
  var sheet = getSS().getSheetByName('Permits');
  if (!sheet) return 0;
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return 0;

  var values = sheet.getRange(2, 6, lastRow - 1, 1).getValues();
  var count = 0;
  for (var i = 0; i < values.length; i++) {
    if (String(values[i][0] || '') === 'Menunggu') count++;
  }
  return count;
}

function getSettingsPanelData() {
  try {
    var settings = getSettings() || {};
    var users = getSheetData('Users') || [];
    var allUsers = users.slice(1);

    return {
      success: true,
      settings: settings,
      allUsers: allUsers,
      allPermits: [],
      stats: {
        totalPegawai: allUsers.length,
        absenHariIni: countTodayAttendance_(),
        izinPending: countPendingPermits_()
      }
    };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

function getAdminPanelData() {
  try {
    var users = getSheetData('Users') || [];
    var permits = getSheetData('Permits') || [];
    var attendance = getSheetData('Attendance') || [];
    var settings = getSettings() || {};
    var tz = getSS().getSpreadsheetTimeZone();
    var today = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');

    var allUsers = users.slice(1);
    var allPermits = permits.slice(1).reverse();
    var allAttendance = attendance.slice(1);

    return {
      success: true,
      settings: settings,
      allUsers: allUsers,
      allPermits: [],
      stats: {
        totalPegawai: allUsers.length,
        absenHariIni: allAttendance.filter(function(row) {
          return row && row[2] == today;
        }).length,
        izinPending: allPermits.filter(function(row) {
          return row && row[5] === 'Menunggu';
        }).length
      }
    };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}
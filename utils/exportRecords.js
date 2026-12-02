const FILE_NAME = '加油记录.xlsx'
const HEADERS = [
  '加油日期', '油品标号', '金额（元）', '里程（km）',
  '油价（元/L）', '加油量（L）', '是否加满', '是否亮灯'
]
const COLUMN_WIDTHS = [14, 12, 15, 15, 16, 15, 12, 12]

function dateCell(value) {
  if (!value) return null
  const text = String(value)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || text < '1900-01-01') return text

  const date = new Date(text + 'T00:00:00Z')
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== text) return text

  // Convert calendar dates without local time and account for Excel's fictitious 1900-02-29.
  const days = (date.getTime() - Date.UTC(1899, 11, 31)) / 86400000
  const serial = text >= '1900-03-01' ? days + 1 : days
  return { t: 'n', v: serial, z: 'yyyy-mm-dd' }
}

function numberCell(value, format, allowZero = false) {
  if (value == null || String(value).trim() === '') return null
  const number = Number(value)
  if (!Number.isFinite(number) || number < 0 || (number === 0 && !allowZero)) return null
  return { t: 'n', v: number, z: format }
}

function createWorkbook(records) {
  const XLSX = require('./vendor/sheetjs/xlsx.mini.min.js')
  const sorted = [...records].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
  const rows = sorted.map(record => [
    dateCell(record.date),
    record.fuelGrade == null ? null : String(record.fuelGrade),
    numberCell(record.amount, '#,##0.00', true),
    numberCell(record.mileage, 'General'),
    numberCell(record.price, '0.00#'),
    numberCell(record.liters, '#,##0.00'),
    record.isFullTank ? '是' : '否',
    record.isLowFuelLight ? '是' : '否'
  ])

  const sheet = XLSX.utils.aoa_to_sheet([HEADERS, ...rows])
  sheet['!cols'] = COLUMN_WIDTHS.map(wch => ({ wch }))
  sheet['!autofilter'] = { ref: sheet['!ref'] }

  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, sheet, '加油记录')
  return XLSX.write(workbook, { bookType: 'xlsx', type: 'array', compression: true })
}

function getFilePath() {
  return wx.env.USER_DATA_PATH + '/' + FILE_NAME
}

async function exportRecords(records) {
  const data = createWorkbook(records)
  const filePath = getFilePath()
  await new Promise((resolve, reject) => {
    wx.getFileSystemManager().writeFile({
      filePath,
      data,
      success: resolve,
      fail: reject
    })
  })
  return filePath
}

function exportRecordsSync(records) {
  const data = createWorkbook(records)
  const filePath = getFilePath()
  wx.getFileSystemManager().writeFileSync(filePath, data)
  return filePath
}

function clearExportedRecords() {
  const fs = wx.getFileSystemManager()
  fs.unlink({
    filePath: getFilePath(),
    fail: error => {
      if (!(error.errMsg || '').includes('no such file')) {
        console.warn('清除导出文件失败:', error)
      }
    }
  })
}

module.exports = { FILE_NAME, exportRecords, exportRecordsSync, clearExportedRecords }

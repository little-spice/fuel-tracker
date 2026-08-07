const STORAGE_KEY = 'fuel_records'
const USER_KEY = 'fuel_user_profile'
const config = require('../config')

function getAll() {
  return wx.getStorageSync(STORAGE_KEY) || []
}

function saveAll(records) {
  wx.setStorageSync(STORAGE_KEY, records)
}

function add(record) {
  const records = getAll()
  record.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
  record.createTime = new Date().toISOString()
  // 无单价时不存储升数，避免 0 值污染油耗计算
  record.liters = record.price > 0 ? Number((record.amount / record.price).toFixed(2)) : null
  records.unshift(record)
  saveAll(records)
  return record
}

function update(id, data) {
  const records = getAll()
  const idx = records.findIndex(r => r.id === id)
  if (idx === -1) return null
  if (data.amount != null && data.price != null && Number(data.price) > 0) {
    data.liters = Number((Number(data.amount) / Number(data.price)).toFixed(2))
  } else if (data.price != null && Number(data.price) === 0) {
    data.liters = null
  }
  records[idx] = { ...records[idx], ...data }
  saveAll(records)
  return records[idx]
}

function remove(id) {
  const records = getAll().filter(r => r.id !== id)
  saveAll(records)
  return records
}

function getById(id) {
  return getAll().find(r => r.id === id) || null
}

function getUserProfile() {
  const saved = wx.getStorageSync(USER_KEY) || {}
  // 从本地 config.js 合并默认值（不覆盖已保存的值）
  if (!saved.apiId && config.apiId) saved.apiId = config.apiId
  if (!saved.apiKey && config.apiKey) saved.apiKey = config.apiKey
  if (!saved.region && config.defaultRegion) saved.region = config.defaultRegion
  return saved
}

function saveUserProfile(profile) {
  wx.setStorageSync(USER_KEY, profile)
}

module.exports = {
  getAll,
  saveAll,
  add,
  update,
  remove,
  getById,
  getUserProfile,
  saveUserProfile
}

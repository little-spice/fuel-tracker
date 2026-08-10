const config = require('../config')
const cloudSync = require('./cloudSync')

const STORAGE_KEY = 'fuel_records'
const USER_KEY = 'fuel_user_profile'

function getAll() {
  return wx.getStorageSync(STORAGE_KEY) || []
}

function saveAll(records) {
  wx.setStorageSync(STORAGE_KEY, records)
}

async function add(record) {
  const records = getAll()
  record.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
  record.createTime = new Date().toISOString()
  record.liters = record.price > 0 ? Number((record.amount / record.price).toFixed(2)) : null
  records.unshift(record)
  saveAll(records)

  // 推送到云端
  const pushResult = await cloudSync.pushRecord(record).catch(e => ({ error: e.message || '未知错误' }))
  if (pushResult && pushResult.error) {
    console.error('[storage] add 云端推送失败:', pushResult.error)
    record.cloudError = pushResult.error
  }
  return record
}

async function update(id, data) {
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

  // 推送到云端
  const pushResult = await cloudSync.pushRecord(records[idx]).catch(e => ({ error: e.message || '未知错误' }))
  if (pushResult && pushResult.error) {
    console.error('[storage] update 云端推送失败:', pushResult.error)
    records[idx].cloudError = pushResult.error
  }
  return records[idx]
}

function remove(id) {
  const records = getAll().filter(r => r.id !== id)
  saveAll(records)

  // 异步从云端删除
  cloudSync.deleteRecord(id).catch(e => console.warn('云端删除记录失败:', e))
  return records
}

function getById(id) {
  return getAll().find(r => r.id === id) || null
}

function getUserProfile() {
  const saved = wx.getStorageSync(USER_KEY) || {}
  if (!saved.apiId && config.apiId) saved.apiId = config.apiId
  if (!saved.apiKey && config.apiKey) saved.apiKey = config.apiKey
  if (!saved.region && config.defaultRegion) saved.region = config.defaultRegion
  return saved
}

function saveUserProfile(profile) {
  wx.setStorageSync(USER_KEY, profile)
  // 异步推送到云端（不上传敏感凭证）
  const { apiId, apiKey, ...safeProfile } = profile
  cloudSync.pushProfile(safeProfile).catch(e => console.warn('云端推送配置失败:', e))
}

/**
 * 清除所有数据：本地 + 云端（加油记录 + 个人资料）
 */
function clearAll() {
  wx.removeStorageSync(STORAGE_KEY)
  wx.removeStorageSync(USER_KEY)
  cloudSync.clearAllRecords().catch(e => console.warn('云端清除记录失败:', e))
  cloudSync.clearProfile().catch(e => console.warn('云端清除配置失败:', e))
}

/**
 * 从云端拉取数据并合并到本地
 * 合并规则：云端有而本地没有的记录 → 添加到本地
 *           同名 localId → 以 updateTime 较新者为准
 */
async function syncFromCloud() {
  const app = getApp()
  if (!app || !app.globalData.cloudReady) return { records: 0, profile: false }

  // 同步记录
  const cloudRecords = await cloudSync.pullRecords()
  console.log('[syncFromCloud] 云端返回记录数:', cloudRecords ? cloudRecords.length : 'null')
  let recordCount = 0
  if (cloudRecords && cloudRecords.length > 0) {
    const local = getAll()
    const localMap = {}
    local.forEach(r => { localMap[r.id] = r })

    cloudRecords.forEach(cr => {
      // 优先用 localId，没有则用云端的 _id 作为标识
      const localId = cr.localId || cr._id
      if (!localId) return
      const localRecord = localMap[localId]
      if (!localRecord) {
        // 本地没有，添加（用 localId 或 _id 作为 id）
        local.unshift({
          id: localId,
          date: cr.date,
          fuelGrade: cr.fuelGrade || '',
          mileage: cr.mileage != null ? Number(cr.mileage) : 0,
          amount: Number(cr.amount) || 0,
          price: cr.price != null ? Number(cr.price) : null,
          liters: cr.liters != null ? Number(cr.liters) : null,
          isFullTank: !!cr.isFullTank,
          isLowFuelLight: !!cr.isLowFuelLight,
          createTime: cr.createTime
        })
        recordCount++
      } else if (cr.updateTime > (localRecord.updateTime || localRecord.createTime || '')) {
        // 云端更新
        localRecord.date = cr.date
        localRecord.fuelGrade = cr.fuelGrade
        localRecord.mileage = cr.mileage != null ? Number(cr.mileage) : 0
        localRecord.amount = Number(cr.amount) || 0
        localRecord.price = cr.price != null ? Number(cr.price) : null
        localRecord.liters = cr.liters != null ? Number(cr.liters) : null
        localRecord.isFullTank = !!cr.isFullTank
        localRecord.isLowFuelLight = !!cr.isLowFuelLight
        recordCount++
      }
    })
    saveAll(local)
  }

  // 同步配置
  let profileSynced = false
  const cloudProfile = await cloudSync.pullProfile()
  if (cloudProfile) {
    const local = getUserProfile()
    const cloudUpdate = cloudProfile.updateTime || ''
    const localUpdate = local.updateTime || ''
    if (cloudUpdate > localUpdate) {
      local.nickName = cloudProfile.nickName || local.nickName
      local.carModel = cloudProfile.carModel || local.carModel
      local.region = cloudProfile.region || local.region
      local.regionFull = cloudProfile.regionFull || local.regionFull
      local.defaultFuelGrade = cloudProfile.defaultFuelGrade || local.defaultFuelGrade
      local.updateTime = cloudUpdate
      wx.setStorageSync(USER_KEY, local)
      profileSynced = true
    }
  }

  return { records: recordCount, profile: profileSynced }
}

module.exports = {
  getAll,
  saveAll,
  add,
  update,
  remove,
  getById,
  getUserProfile,
  saveUserProfile,
  syncFromCloud,
  clearAll
}

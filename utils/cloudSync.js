// 延迟获取 app 实例（避免模块加载时 getApp() 返回 undefined）
function getAppSafe() {
  return getApp()
}

// 云调用超时包装
function withTimeout(promise, ms = 8000) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('请求超时')), ms))
  ])
}

const COLLECTION_RECORDS = 'fuel_records'
const COLLECTION_PROFILE = 'user_profile'

/**
 * 从云端拉取加油记录，与本地合并
 * 注意：需在云开发控制台将 fuel_records 集合权限设为「仅创建者可读写」
 */
async function pullRecords() {
  if (!getAppSafe().globalData.cloudReady) return null
  try {
    const db = wx.cloud.database()
    const MAX_LIMIT = 20
    let allData = []
    let skip = 0
    let batch = 0
    while (true) {
      batch++
      const res = await db.collection(COLLECTION_RECORDS)
        .skip(skip)
        .limit(MAX_LIMIT)
        .get()
      if (!res.data || res.data.length === 0) break
      allData = allData.concat(res.data)
      skip += MAX_LIMIT
      console.log('[pullRecords] 第' + batch + '批: ' + res.data.length + ' 条，累计: ' + allData.length)
    }
    console.log('[pullRecords] 拉取完成，共 ' + allData.length + ' 条')
    return allData
  } catch (e) {
    console.warn('云同步拉取记录失败:', e.errMsg || e.message || e)
    return null
  }
}

/**
 * 将单条记录推送到云端
 */
async function pushRecord(record) {
  if (!getAppSafe().globalData.cloudReady) return false
  try {
    const db = wx.cloud.database()
    const cloudRecord = {
      localId: record.id,
      date: record.date,
      fuelGrade: record.fuelGrade || '',
      mileage: record.mileage != null ? Number(record.mileage) : null,
      amount: Number(record.amount) || 0,
      price: record.price != null ? Number(record.price) : null,
      liters: record.liters != null ? Number(record.liters) : null,
      isFullTank: !!record.isFullTank,
      isLowFuelLight: !!record.isLowFuelLight,
      createTime: record.createTime || new Date().toISOString(),
      updateTime: new Date().toISOString()
    }
    // upsert: 查找同 localId 的已有文档
    const exist = await withTimeout(
      db.collection(COLLECTION_RECORDS)
        .where({ localId: record.id })
        .get()
    )
    if (exist.data.length > 0) {
      await withTimeout(db.collection(COLLECTION_RECORDS).doc(exist.data[0]._id).update({ data: cloudRecord }))
    } else {
      await withTimeout(db.collection(COLLECTION_RECORDS).add({ data: cloudRecord }))
    }
    console.log('[cloudSync] pushRecord 成功:', record.id)
    return true
  } catch (e) {
    const raw = e.errMsg || e.message || JSON.stringify(e)
    console.error('[cloudSync] pushRecord:', raw)
    // 直接显示原始错误，方便排查
    let short = raw
    if (short.length > 40) short = short.slice(0, 40) + '…'
    return { error: short }
  }
}

/**
 * 从云端删除单条记录
 */
async function deleteRecord(localId) {
  if (!getAppSafe().globalData.cloudReady) return false
  try {
    const db = wx.cloud.database()
    const exist = await db.collection(COLLECTION_RECORDS)
      .where({ localId })
      .get()
    if (exist.data.length > 0) {
      await db.collection(COLLECTION_RECORDS).doc(exist.data[0]._id).remove()
    }
    return true
  } catch (e) {
    console.warn('云同步删除记录失败:', e)
    return false
  }
}

/**
 * 从云端拉取用户配置
 */
async function pullProfile() {
  if (!getAppSafe().globalData.cloudReady) return null
  try {
    const db = wx.cloud.database()
    const res = await db.collection(COLLECTION_PROFILE)
      .get()
    return res.data.length > 0 ? res.data[0] : null
  } catch (e) {
    console.warn('云同步拉取配置失败:', e)
    return null
  }
}

/**
 * 推送用户配置到云端
 */
async function pushProfile(profile) {
  if (!getAppSafe().globalData.cloudReady) return false
  try {
    const db = wx.cloud.database()
    const data = {
      nickName: profile.nickName || '',
      carModel: profile.carModel || '',
      region: profile.region || '',
      regionFull: profile.regionFull || '',
      defaultFuelGrade: profile.defaultFuelGrade || '',
      updateTime: new Date().toISOString()
    }
    // upsert: 每个用户只保留一份 profile，自动清理旧数据
    const exist = await withTimeout(db.collection(COLLECTION_PROFILE).get())
    if (exist.data.length > 0) {
      // 更新第一条
      await withTimeout(db.collection(COLLECTION_PROFILE).doc(exist.data[0]._id).update({ data }))
      // 删除多余的旧文档
      for (let i = 1; i < exist.data.length; i++) {
        await withTimeout(db.collection(COLLECTION_PROFILE).doc(exist.data[i]._id).remove())
      }
    } else {
      await withTimeout(db.collection(COLLECTION_PROFILE).add({ data }))
    }
    return true
  } catch (e) {
    const raw = e.errMsg || e.message || JSON.stringify(e)
    console.error('[cloudSync] pushProfile:', raw)
    return { error: raw }
  }
}

/**
 * 清除当前用户的所有云端记录
 */
async function clearAllRecords() {
  if (!getAppSafe().globalData.cloudReady) return false
  try {
    const db = wx.cloud.database()
    const MAX_LIMIT = 100
    const countRes = await db.collection(COLLECTION_RECORDS)
      .count()
    const total = countRes.total
    for (let i = 0; i < total; i += MAX_LIMIT) {
      const res = await db.collection(COLLECTION_RECORDS)
        .limit(MAX_LIMIT)
        .get()
      for (const item of res.data) {
        await db.collection(COLLECTION_RECORDS).doc(item._id).remove()
      }
    }
    return true
  } catch (e) {
    console.warn('云端清除记录失败:', e)
    return false
  }
}

/**
 * 清除当前用户的云端配置
 */
async function clearProfile() {
  if (!getAppSafe().globalData.cloudReady) return false
  try {
    const db = wx.cloud.database()
    const exist = await db.collection(COLLECTION_PROFILE)
      .get()
    for (const item of exist.data) {
      await db.collection(COLLECTION_PROFILE).doc(item._id).remove()
    }
    return true
  } catch (e) {
    console.warn('云端清除配置失败:', e)
    return false
  }
}

/**
 * 一次性清理：删除当前用户在 user_profile 中的所有冗余文档，只保留最新一条
 */
async function cleanupOldProfiles() {
  if (!getAppSafe().globalData.cloudReady) return
  try {
    const db = wx.cloud.database()
    const exist = await db.collection(COLLECTION_PROFILE).get()
    if (exist.data.length <= 1) return
    // 按 updateTime 排序，保留最新，删除其余
    exist.data.sort((a, b) => (b.updateTime || '').localeCompare(a.updateTime || ''))
    for (let i = 1; i < exist.data.length; i++) {
      await db.collection(COLLECTION_PROFILE).doc(exist.data[i]._id).remove()
    }
    console.log('[cloudSync] 清理了 ' + (exist.data.length - 1) + ' 条冗余 profile')
  } catch (e) {
    console.warn('[cloudSync] 清理 profile 失败:', e)
  }
}

/**
 * 提交用户反馈到云端
 */
async function pushFeedback(content) {
  if (!getAppSafe().globalData.cloudReady) return false
  try {
    const db = wx.cloud.database()
    const _ = db.command

    // 今天 00:00:00 的 ISO 字符串
    const today = new Date()
    today.setHours(0, 0, 0, 0)

    // 查今天是否已反馈过
    const exist = await withTimeout(
      db.collection('feedback')
        .where({ createTime: _.gte(today.toISOString()) })
        .count()
    )
    if (exist.total > 0) {
      return { error: '今天已提交过反馈，明天再来吧' }
    }

    await withTimeout(
      db.collection('feedback').add({
        data: {
          content: content,
          createTime: new Date().toISOString()
        }
      })
    )
    return true
  } catch (e) {
    const raw = e.errMsg || e.message || JSON.stringify(e)
    console.warn('提交反馈失败:', raw)
    return { error: raw }
  }
}

module.exports = {
  pullRecords,
  pushRecord,
  deleteRecord,
  pullProfile,
  pushProfile,
  clearAllRecords,
  clearProfile,
  pushFeedback,
  cleanupOldProfiles
}

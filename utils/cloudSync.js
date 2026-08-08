const app = getApp()

const COLLECTION_RECORDS = 'fuel_records'
const COLLECTION_PROFILE = 'user_profile'

/**
 * 从云端拉取加油记录，与本地合并（云端数据优先）
 */
async function pullRecords() {
  if (!app.globalData.cloudReady) return null
  try {
    const db = wx.cloud.database()
    const res = await db.collection(COLLECTION_RECORDS).get()
    return res.data || []
  } catch (e) {
    console.warn('云同步拉取记录失败:', e)
    return null
  }
}

/**
 * 将单条记录推送到云端（存在则更新，不存在则新增）
 */
async function pushRecord(record) {
  if (!app.globalData.cloudReady) return false
  try {
    const db = wx.cloud.database()
    // 检查是否已存在
    const exist = await db.collection(COLLECTION_RECORDS)
      .where({ localId: record.id })
      .get()

    const cloudRecord = {
      localId: record.id,
      date: record.date,
      fuelGrade: record.fuelGrade || '',
      mileage: record.mileage || 0,
      amount: Number(record.amount) || 0,
      price: record.price != null ? Number(record.price) : null,
      liters: record.liters != null ? Number(record.liters) : null,
      isFullTank: !!record.isFullTank,
      isLowFuelLight: !!record.isLowFuelLight,
      createTime: record.createTime || new Date().toISOString(),
      updateTime: new Date().toISOString()
    }

    if (exist.data.length > 0) {
      await db.collection(COLLECTION_RECORDS)
        .doc(exist.data[0]._id)
        .update({ data: cloudRecord })
    } else {
      await db.collection(COLLECTION_RECORDS).add({ data: cloudRecord })
    }
    return true
  } catch (e) {
    console.warn('云同步推送记录失败:', e)
    return false
  }
}

/**
 * 从云端删除单条记录
 */
async function deleteRecord(localId) {
  if (!app.globalData.cloudReady) return false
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
  if (!app.globalData.cloudReady) return null
  try {
    const db = wx.cloud.database()
    const res = await db.collection(COLLECTION_PROFILE).get()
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
  if (!app.globalData.cloudReady) return false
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

    const exist = await db.collection(COLLECTION_PROFILE).get()
    if (exist.data.length > 0) {
      await db.collection(COLLECTION_PROFILE)
        .doc(exist.data[0]._id)
        .update({ data })
    } else {
      await db.collection(COLLECTION_PROFILE).add({ data })
    }
    return true
  } catch (e) {
    console.warn('云同步推送配置失败:', e)
    return false
  }
}

module.exports = {
  pullRecords,
  pushRecord,
  deleteRecord,
  pullProfile,
  pushProfile
}

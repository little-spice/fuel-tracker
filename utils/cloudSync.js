const app = getApp()

const COLLECTION_RECORDS = 'fuel_records'
const COLLECTION_PROFILE = 'user_profile'

function getOpenid() {
  return (app && app.globalData && app.globalData.openid) || ''
}

/**
 * 从云端拉取加油记录，与本地合并
 * 注意：需在云开发控制台将 fuel_records 集合权限设为「仅创建者可读写」
 */
async function pullRecords() {
  if (!app.globalData.cloudReady) return null
  try {
    const db = wx.cloud.database()
    const res = await db.collection(COLLECTION_RECORDS)
      .where({ _openid: getOpenid() })
      .get()
    return res.data || []
  } catch (e) {
    console.warn('云同步拉取记录失败:', e)
    return null
  }
}

/**
 * 将单条记录推送到云端
 */
async function pushRecord(record) {
  if (!app.globalData.cloudReady) return false
  const openid = getOpenid()
  try {
    const db = wx.cloud.database()
    const exist = await db.collection(COLLECTION_RECORDS)
      .where({ localId: record.id, _openid: openid })
      .get()

    const cloudRecord = {
      _openid: openid,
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
  const openid = getOpenid()
  try {
    const db = wx.cloud.database()
    const exist = await db.collection(COLLECTION_RECORDS)
      .where({ localId, _openid: openid })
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
  const openid = getOpenid()
  try {
    const db = wx.cloud.database()
    const res = await db.collection(COLLECTION_PROFILE)
      .where({ _openid: openid })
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
  if (!app.globalData.cloudReady) return false
  const openid = getOpenid()
  try {
    const db = wx.cloud.database()
    const data = {
      _openid: openid,
      nickName: profile.nickName || '',
      carModel: profile.carModel || '',
      region: profile.region || '',
      regionFull: profile.regionFull || '',
      defaultFuelGrade: profile.defaultFuelGrade || '',
      updateTime: new Date().toISOString()
    }

    const exist = await db.collection(COLLECTION_PROFILE)
      .where({ _openid: openid })
      .get()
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

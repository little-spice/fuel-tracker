const storage = require('../../utils/storage')

Page({
  data: {
    records: [],
    totalAmount: '0',
    totalLiters: '0',
    avgCostPerKm: '--',
    avgConsumption: '--',
    totalMileage: '0',
    recordCount: 0,
    gradeStats: [],
    hasChartData: false,
    latestConsumption: '--',
    latestCostPerKm: '--'
  },
  onShow() {
    this.compute()
  },
  compute() {
    const records = storage.getAll()
    // 修正旧版本数据
    records.forEach(r => {
      if (r.liters === '0.00' || r.liters === 0 || (r.liters !== null && Number(r.liters) <= 0)) {
        r.liters = null
      }
    })
    if (records.some(r => r.liters === null)) {
      storage.saveAll(records)
    }
    if (!records.length) {
      this.setData({ records: [], hasChartData: false })
      return
    }

    const totalAmount = records.reduce((s, r) => s + Number(r.amount), 0)

    // 只统计有升数的记录
    const priced = records.filter(r => r.liters !== null && Number(r.liters) > 0)
    const totalLiters = priced.reduce((s, r) => s + Number(r.liters), 0)

    // 按里程排序
    const sorted = [...records].filter(r => r.mileage > 0).sort((a, b) => a.mileage - b.mileage)
    let totalMileage = 0
    if (sorted.length >= 2) {
      totalMileage = sorted[sorted.length - 1].mileage - sorted[0].mileage
    }

    // ===== 月度加油金额汇总 =====
    const monthlyMap = {}
    records.forEach(r => {
      if (!r.date) return
      const monthKey = r.date.slice(0, 7) // YYYY-MM
      if (!monthlyMap[monthKey]) {
        monthlyMap[monthKey] = { month: monthKey, amount: 0, count: 0 }
      }
      monthlyMap[monthKey].amount += Number(r.amount) || 0
      monthlyMap[monthKey].count++
    })
    const monthlyData = Object.values(monthlyMap).sort((a, b) => a.month.localeCompare(b.month))

    // ===== 锚点区间计算（保留给油耗/油费卡片用）=====
    const allAnchors = sorted.filter(r => r.isFullTank || r.isLowFuelLight)

    const buildIntervals = (anchorType) => {
      const typedAnchors = allAnchors.filter(r =>
        anchorType === 'full' ? r.isFullTank : r.isLowFuelLight
      )
      const result = []

      for (let i = 1; i < typedAnchors.length; i++) {
        const prev = typedAnchors[i - 1]
        const curr = typedAnchors[i]
        const kmDiff = curr.mileage - prev.mileage
        if (kmDiff <= 0) continue

        let fuelLiters = null
        let fuelAmount = null
        const isFull = anchorType === 'full'

        if (isFull) {
          if (curr.liters !== null && Number(curr.liters) > 0) fuelLiters = Number(curr.liters)
          fuelAmount = Number(curr.amount) || null
        } else {
          if (prev.liters !== null && Number(prev.liters) > 0) fuelLiters = Number(prev.liters)
          fuelAmount = Number(prev.amount) || null
        }

        let tag = isFull ? '加满→加满' : '亮灯→亮灯'

        if (fuelLiters === null || fuelLiters <= 0 || fuelAmount === null || fuelAmount <= 0) {
          const prevIdx = sorted.findIndex(r => r.id === prev.id)
          const currIdx = sorted.findIndex(r => r.id === curr.id)
          if (prevIdx >= 0 && currIdx >= 0) {
            let sumL = 0, sumA = 0
            for (let j = prevIdx; j <= currIdx; j++) {
              const l = sorted[j].liters !== null ? Number(sorted[j].liters) : 0
              const a = Number(sorted[j].amount) || 0
              if (l > 0) sumL += l
              if (a > 0) sumA += a
            }
            if (fuelLiters === null || fuelLiters <= 0) fuelLiters = sumL > 0 ? sumL : null
            if (fuelAmount === null || fuelAmount <= 0) fuelAmount = sumA > 0 ? sumA : null
          }
          tag += '(阶段)'
        }

        if ((fuelLiters === null || fuelLiters <= 0) && (fuelAmount === null || fuelAmount <= 0)) continue

        const consumption = fuelLiters !== null && fuelLiters > 0 ? (fuelLiters / kmDiff) * 100 : null
        const costPerKm = fuelAmount !== null && fuelAmount > 0 ? fuelAmount / kmDiff : null

        result.push({
          date: curr.date,
          consumption,
          costPerKm,
          kmDiff,
          sumLiters: fuelLiters !== null ? fuelLiters.toFixed(1) : '--',
          sumAmount: fuelAmount !== null ? fuelAmount.toFixed(0) : '--',
          tag
        })
      }
      return result
    }

    const fullIntervals = buildIntervals('full')
    const lightIntervals = buildIntervals('light')

    const intervalMap = {}
    for (const iv of [...fullIntervals, ...lightIntervals]) {
      const key = iv.date
      if (!intervalMap[key]) {
        intervalMap[key] = iv
      } else {
        const existing = intervalMap[key]
        const existingIsStage = existing.tag.includes('(阶段)')
        const ivIsStage = iv.tag.includes('(阶段)')
        if (existingIsStage && !ivIsStage) intervalMap[key] = iv
        else if (!existingIsStage && ivIsStage) { /* keep existing */ }
        else if (!existingIsStage && !ivIsStage && iv.tag.includes('加满')) intervalMap[key] = iv
      }
    }
    const intervals = Object.values(intervalMap).sort((a, b) => a.date.localeCompare(b.date))

let avgConsumption = '--'
let latestConsumption = '--'
let avgCostPerKm = '--'
let latestCostPerKm = '--'

const hasConsumption = intervals.filter(iv => iv.consumption !== null)
const hasCost = intervals.filter(iv => iv.costPerKm !== null)

// 优先使用锚点区间计算（连续加满/亮灯校正）
if (hasConsumption.length > 0) {
  const avg = hasConsumption.reduce((s, iv) => s + iv.consumption, 0) / hasConsumption.length
  avgConsumption = avg.toFixed(2)
  latestConsumption = hasConsumption[hasConsumption.length - 1].consumption.toFixed(2)
}

if (hasCost.length > 0) {
  const avg = hasCost.reduce((s, iv) => s + iv.costPerKm, 0) / hasCost.length
  avgCostPerKm = avg.toFixed(2)
  latestCostPerKm = hasCost[hasCost.length - 1].costPerKm.toFixed(2)
}

// 新规则：无连续加满/亮灯但≥10条记录时，用累计法兜底
// 累计加油费用 ÷ 累计里程 = 每公里油费
// 累计加油量 ÷ 累计里程 × 100 = 百公里油耗
if (records.length >= 10 && totalMileage > 0) {
  if (avgCostPerKm === '--') {
    const fallbackCost = totalAmount / totalMileage
    avgCostPerKm = fallbackCost.toFixed(2)
    latestCostPerKm = avgCostPerKm
  }
  if (avgConsumption === '--' && totalLiters > 0) {
    const fallbackConsumption = (totalLiters / totalMileage) * 100
    avgConsumption = fallbackConsumption.toFixed(2)
    latestConsumption = avgConsumption
  }
}

// 标号分布
const gradeMap = {}
records.forEach(r => {
      if (!gradeMap[r.fuelGrade]) {
        gradeMap[r.fuelGrade] = { grade: r.fuelGrade, count: 0, totalAmount: 0, totalLiters: 0 }
      }
      gradeMap[r.fuelGrade].count++
      gradeMap[r.fuelGrade].totalAmount += Number(r.amount)
      if (r.liters !== null && Number(r.liters) > 0) {
        gradeMap[r.fuelGrade].totalLiters += Number(r.liters)
      }
    })
    const maxLiters = Math.max(...Object.values(gradeMap).map(g => g.totalLiters), 1)
    const gradeStats = Object.values(gradeMap).map(g => ({
      ...g,
      totalAmount: g.totalAmount.toFixed(0),
      totalLiters: g.totalLiters.toFixed(1),
      barWidth: maxLiters > 0 ? (g.totalLiters / maxLiters * 100).toFixed(0) : 0
    }))

    this.setData({
      records,
      totalAmount: totalAmount.toFixed(0),
      totalLiters: totalLiters.toFixed(1),
      avgCostPerKm,
      avgConsumption,
      totalMileage: String(totalMileage),
      recordCount: records.length,
      gradeStats,
      hasChartData: monthlyData.length >= 1,
      latestConsumption,
      latestCostPerKm
    })

    if (monthlyData.length >= 1) {
      this.monthlyData = monthlyData
      this.drawChart(monthlyData)
    }
  },
  onHelpCost() {
    wx.showModal({
      title: '每公里油费计算规则',
      content: '准确计算：需要连续两次标记"加满"或"亮灯"，通过区间内加油费用除以行驶里程得出。\n\n粗略估算：需要至少十次及以上连续加油记录，通过累计加油费用除以累计行驶里程得出。',
      showCancel: false,
      confirmText: '知道了'
    })
  },
  onHelpConsumption() {
    wx.showModal({
      title: '每百公里油耗计算规则',
      content: '准确计算：需要连续两次标记"加满"或"亮灯"，通过区间内加油量除以行驶里程×100得出。\n\n粗略估算：需要至少十次及以上连续加油记录，通过累计加油量除以累计行驶里程×100得出。',
      showCancel: false,
      confirmText: '知道了'
    })
  },
  drawChart(monthlyData) {
    const query = wx.createSelectorQuery().in(this)
    query.select('#monthlyChart')
      .fields({ node: true, size: true })
      .exec((res) => {
        if (!res[0] || !res[0].node) {
          setTimeout(() => this.drawChart(monthlyData), 200)
          return
        }
        const canvas = res[0].node
        const ctx = canvas.getContext('2d')
        const dpr = wx.getSystemInfoSync().pixelRatio
        const width = res[0].width
        const height = res[0].height
        canvas.width = width * dpr
        canvas.height = height * dpr
        ctx.scale(dpr, dpr)

        const data = monthlyData.map(m => ({
          label: m.month.slice(5), // MM
          value: m.amount
        }))

        const pad = { top: 30, right: 30, bottom: 50, left: 58 }
        const plotW = width - pad.left - pad.right
        const plotH = height - pad.top - pad.bottom

        const vals = data.map(d => d.value)
        const maxV = Math.ceil(Math.max(...vals) * 1.15)
        const minV = 0

        const barGap = 12
        const barCount = data.length
        const barW = barCount > 1 ? Math.min(40, (plotW - barGap * (barCount - 1)) / barCount) : 48
        const totalBarsW = barW * barCount + barGap * (barCount - 1)
        const offsetX = (plotW - totalBarsW) / 2

        ctx.clearRect(0, 0, width, height)
        ctx.fillStyle = '#fafbfc'
        ctx.fillRect(0, 0, width, height)

        // 网格线
        const gridLines = 4
        ctx.strokeStyle = '#e8ecf1'
        ctx.lineWidth = 0.5
        for (let k = 0; k <= gridLines; k++) {
          const y = pad.top + (k / gridLines) * plotH
          ctx.beginPath()
          ctx.moveTo(pad.left, y)
          ctx.lineTo(pad.left + plotW, y)
          ctx.stroke()
        }

        // 轴线
        ctx.strokeStyle = '#d0d5dd'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(pad.left, pad.top)
        ctx.lineTo(pad.left, pad.top + plotH)
        ctx.lineTo(pad.left + plotW, pad.top + plotH)
        ctx.stroke()

        // Y轴标签
        ctx.fillStyle = '#98a2b3'
        ctx.font = '10px sans-serif'
        ctx.textAlign = 'right'
        for (let k = 0; k <= gridLines; k++) {
          const v = (maxV / gridLines) * k
          const y = pad.top + plotH - (k / gridLines) * plotH
          ctx.fillText('¥' + v.toFixed(0), pad.left - 8, y + 4)
        }

        // Y轴标题
        ctx.save()
        ctx.translate(14, pad.top + plotH / 2)
        ctx.rotate(-Math.PI / 2)
        ctx.textAlign = 'center'
        ctx.fillStyle = '#98a2b3'
        ctx.font = '10px sans-serif'
        ctx.fillText('金额', 0, 0)
        ctx.restore()

        // 柱状图
        data.forEach((d, i) => {
          const x = pad.left + offsetX + i * (barW + barGap)
          const barH = (d.value / maxV) * plotH
          const y = pad.top + plotH - barH

          // 渐变柱
          const gradient = ctx.createLinearGradient(x, y, x, pad.top + plotH)
          gradient.addColorStop(0, '#e94560')
          gradient.addColorStop(0.4, '#ed6b7e')
          gradient.addColorStop(1, '#f5a0ad')
          ctx.fillStyle = gradient

          // 圆角矩形
          const r = 4
          ctx.beginPath()
          ctx.moveTo(x + r, y)
          ctx.lineTo(x + barW - r, y)
          ctx.arcTo(x + barW, y, x + barW, y + r, r)
          ctx.lineTo(x + barW, pad.top + plotH)
          ctx.lineTo(x, pad.top + plotH)
          ctx.lineTo(x, y + r)
          ctx.arcTo(x, y, x + r, y, r)
          ctx.fill()

          // 柱顶金额
          ctx.fillStyle = '#333'
          ctx.font = 'bold 11px sans-serif'
          ctx.textAlign = 'center'
          ctx.fillText('¥' + d.value, x + barW / 2, y - 8)
        })

        // X轴标签
        ctx.fillStyle = '#98a2b3'
        ctx.font = '10px sans-serif'
        ctx.textAlign = 'center'
        data.forEach((d, i) => {
          const x = pad.left + offsetX + i * (barW + barGap) + barW / 2
          ctx.fillText(d.label + '月', x, pad.top + plotH + 20)
        })
      })
  }
})

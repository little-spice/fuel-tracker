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

    // ===== 锚点区间计算 =====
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

        // 加满→加满：用第二次的数据；亮灯→亮灯：用第一次的数据
        if (isFull) {
          if (curr.liters !== null && Number(curr.liters) > 0) fuelLiters = Number(curr.liters)
          fuelAmount = Number(curr.amount) || null
        } else {
          if (prev.liters !== null && Number(prev.liters) > 0) fuelLiters = Number(prev.liters)
          fuelAmount = Number(prev.amount) || null
        }

        let tag = isFull ? '加满→加满' : '亮灯→亮灯'

        // 退化：累加区间内所有升数和金额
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

    // 合并去重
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
      hasChartData: intervals.length >= 1,
      latestConsumption,
      latestCostPerKm
    })

    if (intervals.length >= 1) {
      this.intervals = intervals
      this.drawChart(intervals)
    }
  },
  drawChart(intervals) {
    const query = wx.createSelectorQuery().in(this)
    query.select('#consumptionChart')
      .fields({ node: true, size: true })
      .exec((res) => {
        if (!res[0] || !res[0].node) {
          setTimeout(() => this.drawChart(intervals), 200)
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

        const points = intervals.map(iv => ({
          date: iv.date,
          consumption: iv.consumption,
          label: iv.tag
        }))

        const drawPoints = points.length === 1
          ? [{ ...points[0] }, { ...points[0], date: points[0].date }]
          : points

        const pad = { top: 30, right: 30, bottom: 60, left: 50 }
        const plotW = width - pad.left - pad.right
        const plotH = height - pad.top - pad.bottom

        const vals = drawPoints.map(p => p.consumption)
        const rangePad = Math.max(0.5, (Math.max(...vals) - Math.min(...vals)) * 0.3)
        const minV = Math.max(0, Math.floor(Math.min(...vals) - rangePad))
        const maxV = Math.ceil(Math.max(...vals) + rangePad)
        const range = maxV - minV || 1

        const toX = (i) => pad.left + (i / (drawPoints.length - 1)) * plotW
        const toY = (v) => pad.top + plotH - ((v - minV) / range) * plotH

        ctx.clearRect(0, 0, width, height)
        ctx.fillStyle = '#fafafa'
        ctx.fillRect(0, 0, width, height)

        ctx.strokeStyle = '#eee'
        ctx.lineWidth = 0.5
        for (let k = 0; k <= 4; k++) {
          const y = pad.top + (k / 4) * plotH
          ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(pad.left + plotW, y); ctx.stroke()
        }

        if (intervals.length > 1) {
          const avgVal = intervals.reduce((s, iv) => s + iv.consumption, 0) / intervals.length
          const avgY = toY(avgVal)
          ctx.strokeStyle = '#e94560'
          ctx.lineWidth = 1
          ctx.setLineDash([6, 4])
          ctx.beginPath()
          ctx.moveTo(pad.left, avgY)
          ctx.lineTo(pad.left + plotW, avgY)
          ctx.stroke()
          ctx.setLineDash([])
          ctx.fillStyle = '#e94560'
          ctx.font = '10px sans-serif'
          ctx.textAlign = 'left'
          ctx.fillText('均值 ' + avgVal.toFixed(2), pad.left + 6, avgY - 8)
        }

        ctx.strokeStyle = '#ddd'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(pad.left, pad.top)
        ctx.lineTo(pad.left, pad.top + plotH)
        ctx.lineTo(pad.left + plotW, pad.top + plotH)
        ctx.stroke()

        ctx.fillStyle = '#bbb'
        ctx.font = '10px sans-serif'
        ctx.textAlign = 'right'
        for (let k = 0; k <= 4; k++) {
          const v = minV + (k / 4) * range
          const y = pad.top + plotH - (k / 4) * plotH
          ctx.fillText(v.toFixed(1), pad.left - 6, y + 3)
        }
        ctx.save()
        ctx.translate(10, pad.top + plotH / 2)
        ctx.rotate(-Math.PI / 2)
        ctx.textAlign = 'center'
        ctx.fillStyle = '#bbb'
        ctx.font = '10px sans-serif'
        ctx.fillText('L/100km', 0, 0)
        ctx.restore()

        ctx.textAlign = 'center'
        ctx.fillStyle = '#bbb'
        ctx.font = '10px sans-serif'
        for (let k = 0; k < drawPoints.length; k++) {
          const label = points.length === 1 && k === 1
            ? points[0].date.slice(5)
            : drawPoints[k].date.slice(5)
          ctx.fillText(label, toX(k), pad.top + plotH + 18)
          if (points.length > 1 || k === 0) {
            const pt = points.length === 1 ? points[0] : points[k]
            ctx.fillStyle = '#ddd'
            ctx.font = '9px sans-serif'
            ctx.fillText(pt.label, toX(k), pad.top + plotH + 33)
            ctx.fillStyle = '#bbb'
            ctx.font = '10px sans-serif'
          }
        }

        ctx.beginPath()
        ctx.moveTo(toX(0), pad.top + plotH)
        drawPoints.forEach((p, idx) => ctx.lineTo(toX(idx), toY(p.consumption)))
        ctx.lineTo(toX(drawPoints.length - 1), pad.top + plotH)
        ctx.closePath()
        const gradient = ctx.createLinearGradient(0, pad.top, 0, pad.top + plotH)
        gradient.addColorStop(0, 'rgba(233,69,96,0.18)')
        gradient.addColorStop(1, 'rgba(233,69,96,0.01)')
        ctx.fillStyle = gradient
        ctx.fill()

        ctx.strokeStyle = '#e94560'
        ctx.lineWidth = 2.5
        ctx.lineJoin = 'round'
        ctx.beginPath()
        drawPoints.forEach((p, idx) => {
          if (idx === 0) ctx.moveTo(toX(idx), toY(p.consumption))
          else ctx.lineTo(toX(idx), toY(p.consumption))
        })
        ctx.stroke()

        drawPoints.forEach((p, idx) => {
          if (points.length === 1 && idx === 1) return
          ctx.beginPath()
          ctx.arc(toX(idx), toY(p.consumption), 4, 0, Math.PI * 2)
          ctx.fillStyle = '#fff'
          ctx.fill()
          ctx.strokeStyle = '#e94560'
          ctx.lineWidth = 2
          ctx.stroke()
        })
      })
  }
})

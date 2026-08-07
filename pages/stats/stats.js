const storage = require('../../utils/storage')

Page({
  data: {
    records: [],
    totalAmount: '0',
    totalLiters: '0',
    avgPrice: '0.00',
    avgConsumption: '--',
    totalMileage: '0',
    recordCount: 0,
    gradeStats: [],
    hasChartData: false,
    latestConsumption: '--'
  },
  onShow() {
    this.compute()
  },
  compute() {
    const records = storage.getAll()
    if (!records.length) {
      this.setData({ records: [], hasChartData: false })
      return
    }

    const totalAmount = records.reduce((s, r) => s + Number(r.amount), 0)

    // 只统计有单价的记录的升数和均价
    const priced = records.filter(r => Number(r.price) > 0)
    const totalLiters = priced.reduce((s, r) => s + Number(r.liters), 0)
    const pricedAmount = priced.reduce((s, r) => s + Number(r.amount), 0)
    const avgPrice = totalLiters > 0 ? (pricedAmount / totalLiters).toFixed(2) : '0.00'

    // 按里程排序，过滤有效里程
    const sorted = [...records].filter(r => r.mileage > 0).sort((a, b) => a.mileage - b.mileage)
    let totalMileage = 0
    if (sorted.length >= 2) {
      totalMileage = sorted[sorted.length - 1].mileage - sorted[0].mileage
    }

    // --- 满箱法 / 亮灯法 油耗计算 ---
    // 只有同为"加满"或同为"亮灯"的相邻参考记录之间才能准确计算
    const refs = sorted.filter(r => r.isFullTank || r.isLowFuelLight)

    const intervals = []
    for (let i = 1; i < refs.length; i++) {
      const prev = refs[i - 1]
      const curr = refs[i]
      // 必须同类型（同加满或同亮灯）
      const sameFullTank = prev.isFullTank && curr.isFullTank
      const sameLight = prev.isLowFuelLight && curr.isLowFuelLight
      if (!sameFullTank && !sameLight) continue

      const kmDiff = curr.mileage - prev.mileage
      if (kmDiff <= 0) continue

      // 累加从 prev 之后到 curr（含）之间所有有单价记录的升数
      const prevIdx = sorted.findIndex(r => r.id === prev.id)
      const currIdx = sorted.findIndex(r => r.id === curr.id)
      let sumLiters = 0
      for (let j = prevIdx + 1; j <= currIdx; j++) {
        if (Number(sorted[j].price) > 0) {
          sumLiters += Number(sorted[j].liters)
        }
      }
      if (sumLiters <= 0) continue

      const consumption = (sumLiters / kmDiff) * 100
      const tag = sameFullTank ? '加满→加满' : '亮灯→亮灯'
      intervals.push({
        date: curr.date,
        consumption,
        kmDiff,
        sumLiters: sumLiters.toFixed(1),
        tag
      })
    }

    let avgConsumption = '--'
    let latestConsumption = '--'
    if (intervals.length > 0) {
      const avg = intervals.reduce((s, iv) => s + iv.consumption, 0) / intervals.length
      avgConsumption = avg.toFixed(2)
      latestConsumption = intervals[intervals.length - 1].consumption.toFixed(2)
    }

    // 标号分布
    const gradeMap = {}
    records.forEach(r => {
      if (!gradeMap[r.fuelGrade]) {
        gradeMap[r.fuelGrade] = { grade: r.fuelGrade, count: 0, totalAmount: 0, totalLiters: 0 }
      }
      gradeMap[r.fuelGrade].count++
      gradeMap[r.fuelGrade].totalAmount += Number(r.amount)
      if (Number(r.price) > 0) {
        gradeMap[r.fuelGrade].totalLiters += Number(r.liters)
      }
    })
    const maxLiters = Math.max(...Object.values(gradeMap).map(g => g.totalLiters))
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
      avgPrice,
      avgConsumption,
      totalMileage: String(totalMileage),
      recordCount: records.length,
      gradeStats,
      hasChartData: intervals.length >= 1,
      latestConsumption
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

        const points = intervals.map((iv, i) => ({
          date: iv.date,
          consumption: iv.consumption,
          label: iv.tag
        }))

        // If only 1 point, duplicate it to draw something visible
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

        // grid
        ctx.strokeStyle = '#eee'
        ctx.lineWidth = 0.5
        for (let i = 0; i <= 4; i++) {
          const y = pad.top + (i / 4) * plotH
          ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(pad.left + plotW, y); ctx.stroke()
        }

        // avg line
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
          // avg label
          ctx.fillStyle = '#e94560'
          ctx.font = '10px sans-serif'
          ctx.textAlign = 'left'
          ctx.fillText('均值 ' + avgVal.toFixed(2), pad.left + 6, avgY - 8)
        }

        // axes
        ctx.strokeStyle = '#ddd'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(pad.left, pad.top)
        ctx.lineTo(pad.left, pad.top + plotH)
        ctx.lineTo(pad.left + plotW, pad.top + plotH)
        ctx.stroke()

        // y-axis labels
        ctx.fillStyle = '#bbb'
        ctx.font = '10px sans-serif'
        ctx.textAlign = 'right'
        for (let i = 0; i <= 4; i++) {
          const v = minV + (i / 4) * range
          const y = pad.top + plotH - (i / 4) * plotH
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

        // x-axis labels
        ctx.textAlign = 'center'
        ctx.fillStyle = '#bbb'
        ctx.font = '10px sans-serif'
        for (let i = 0; i < drawPoints.length; i++) {
          const label = points.length === 1 && i === 1
            ? points[0].date.slice(5)
            : drawPoints[i].date.slice(5)
          ctx.fillText(label, toX(i), pad.top + plotH + 18)
          // tag below date
          if (points.length > 1 || i === 0) {
            const pt = points.length === 1 ? points[0] : points[i]
            ctx.fillStyle = '#ddd'
            ctx.font = '9px sans-serif'
            ctx.fillText(pt.label, toX(i), pad.top + plotH + 33)
            ctx.fillStyle = '#bbb'
            ctx.font = '10px sans-serif'
          }
        }

        // fill area
        ctx.beginPath()
        ctx.moveTo(toX(0), pad.top + plotH)
        drawPoints.forEach((p, i) => ctx.lineTo(toX(i), toY(p.consumption)))
        ctx.lineTo(toX(drawPoints.length - 1), pad.top + plotH)
        ctx.closePath()
        const gradient = ctx.createLinearGradient(0, pad.top, 0, pad.top + plotH)
        gradient.addColorStop(0, 'rgba(233,69,96,0.18)')
        gradient.addColorStop(1, 'rgba(233,69,96,0.01)')
        ctx.fillStyle = gradient
        ctx.fill()

        // line
        ctx.strokeStyle = '#e94560'
        ctx.lineWidth = 2.5
        ctx.lineJoin = 'round'
        ctx.beginPath()
        drawPoints.forEach((p, i) => {
          if (i === 0) ctx.moveTo(toX(i), toY(p.consumption))
          else ctx.lineTo(toX(i), toY(p.consumption))
        })
        ctx.stroke()

        // dots
        drawPoints.forEach((p, i) => {
          if (points.length === 1 && i === 1) return
          ctx.beginPath()
          ctx.arc(toX(i), toY(p.consumption), 4, 0, Math.PI * 2)
          ctx.fillStyle = '#fff'
          ctx.fill()
          ctx.strokeStyle = '#e94560'
          ctx.lineWidth = 2
          ctx.stroke()
        })
      })
  }
})

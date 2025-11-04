import { useMemo, useState, useEffect, Fragment } from 'react'
import { Dialog, Transition } from '@headlessui/react'
import { PieChart, Pie, Cell, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts'

import { summary, apiInventory, riskColors } from './data'
 
function App() {
  

  const [selectedApi, setSelectedApi] = useState(null)
  const [filterShadow, setFilterShadow] = useState(false)
  const [filterRisk, setFilterRisk] = useState('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [sortField, setSortField] = useState('')
  const [sortDir, setSortDir] = useState('asc')
  const [view, setView] = useState('dashboard')
  const [showDigest, setShowDigest] = useState(false)
  const [copied, setCopied] = useState(false)
  const [connected, setConnected] = useState({ splunk: false, crowdstrike: true, firewall: true })
  const [showSplunkModal, setShowSplunkModal] = useState(false)
  const [apiKeyInput, setApiKeyInput] = useState('')
  const [typing, setTyping] = useState(false)

  const filteredData = useMemo(() => {
    let data = apiInventory.filter((api) => {
      if (filterShadow && !api.shadowApi) return false
      if (filterRisk !== 'All' && api.risk !== filterRisk) return false
      if (searchQuery) {
        const q = searchQuery.toLowerCase()
        if (
          !api.endpoint.toLowerCase().includes(q) &&
          !api.method.toLowerCase().includes(q) &&
          !String(api.callsPerDay).includes(q)
        ) {
          return false
        }
      }
      return true
    })

    if (!sortField) return data

    const sorted = [...data].sort((a, b) => {
      if (sortField === 'callsPerDay') {
        return sortDir === 'asc' ? a.callsPerDay - b.callsPerDay : b.callsPerDay - a.callsPerDay
      }
      if (sortField === 'risk') {
        const order = { Low: 0, Medium: 1, High: 2 }
        return sortDir === 'asc' ? order[a.risk] - order[b.risk] : order[b.risk] - order[a.risk]
      }
      return 0
    })

    return sorted
  }, [filterShadow, filterRisk, searchQuery, sortField, sortDir])

  const chartData = useMemo(
    () => [
      { name: 'Low', value: apiInventory.filter((a) => a.risk === 'Low').length },
      { name: 'Medium', value: apiInventory.filter((a) => a.risk === 'Medium').length },
      { name: 'High', value: apiInventory.filter((a) => a.risk === 'High').length },
    ],
    []
  )
  const chartColors = ['#86efac', '#fde68a', '#f87171']

  const sourceChartData = useMemo(() => {
    const counts = {}
    for (const a of apiInventory) {
      const s = a.source || 'Unknown'
      counts[s] = (counts[s] || 0) + 1
    }
    return Object.entries(counts).map(([name, value]) => ({ name, value }))
  }, [])
  const sourceColorMap = {
    Splunk: '#60a5fa',
    CrowdStrike: '#f59e0b',
    'Firewall / Proxy': '#a78bfa',
    Unknown: '#9ca3af',
  }

  const activeChartData = useMemo(() => {
    let active = 0
    let inactive = 0
    for (const a of apiInventory) {
      if ((a.callsPerDay || 0) > 0) active += 1
      else inactive += 1
    }
    return [
      { name: 'Active', value: active },
      { name: 'Inactive', value: inactive },
    ]
  }, [])
  const activeColors = ['#34d399', '#6b7280']

  const deriveCategory = (a) => {
    const p = (a.endpoint || '').toLowerCase()
    if (p.includes('/internal') || p.includes('/debug') || p.includes('/admin')) return 'Internal'
    if (p.includes('partner') || p.includes('webhook')) return 'Partner'
    if (p.includes('metrics') || p.includes('health')) return 'Operational'
    if (p.includes('legacy') || (a.auth || '').toLowerCase() === 'basic') return 'Legacy'
    return 'Public'
  }

  const categoryCounts = useMemo(() => {
    const map = {}
    for (const a of apiInventory) {
      const c = deriveCategory(a)
      map[c] = (map[c] || 0) + 1
    }
    return Object.entries(map).map(([name, value]) => ({ name, value }))
  }, [])

  const aiPurpose = (a) => {
    const p = (a.endpoint || '').toLowerCase()
    const bits = []
    const activity = (a.callsPerDay || 0) > 0 ? 'Active' : 'Inactive'
    if (p.includes('/users')) bits.push('user profiles/accounts')
    else if (p.includes('/orders')) bits.push('order processing')
    else if (p.includes('payments')) bits.push('payment processing')
    else if (p.includes('admin')) bits.push('administration panel')
    else if (p.includes('metrics')) bits.push('observability metrics')
    else if (p.includes('health')) bits.push('health check')
    else if (p.includes('webhook')) bits.push('partner webhook receiver')
    else if (p.includes('/files')) bits.push('file upload/management')
    else if (p.includes('inventory')) bits.push('catalog/inventory read')
    else if (p.includes('feature-flag')) bits.push('feature flag configuration')
    else if (p.includes('legacy') || (a.auth || '').toLowerCase() === 'basic') bits.push('legacy integration')
    else if (p.includes('analytics')) bits.push('analytics read')
    else if (p.includes('billing')) bits.push('billing data read')
    else if (p.includes('notifications')) bits.push('notification dispatch')
    else if (p.includes('exports')) bits.push('data export')
    else bits.push('business API endpoint')

    let exposure = 'Public'
    if (p.includes('/internal') || p.includes('debug') || p.includes('admin')) exposure = 'Internal'
    if (p.includes('partner') || p.includes('webhook')) exposure = 'Partner'

    const auth = (a.auth || 'Unknown')
    const src = a.source ? `Observed via ${a.source}` : 'Observed via tooling'

    return `Likely purpose: ${bits[0]}. ${src}. Exposure: ${exposure}. Auth: ${auth}. Activity: ${activity} (${a.callsPerDay || 0}/day). ${a.shadowApi ? 'Not inventoried (shadow API).' : 'Inventoried.'}`
  }

  const integrationDefs = [
    { key: 'splunk', name: 'Splunk', desc: 'Read-only logs' },
    { key: 'crowdstrike', name: 'CrowdStrike Falcon', desc: 'Telemetry metadata' },
    { key: 'firewall', name: 'Firewall / Proxy', desc: 'HTTP traffic' },
  ]

  const toggleSort = (field) => {
    setSortField((prev) => {
      if (prev === field) {
        setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
        return prev
      }
      setSortDir('asc')
      return field
    })
  }

  const exportCsv = () => {
    const headers = ['Endpoint', 'Method', 'Auth', 'Calls/Day', 'Risk', 'Shadow API']
    const rows = filteredData.map((a) => [
      a.endpoint,
      a.method,
      a.auth,
      a.callsPerDay,
      a.risk,
      a.shadowApi ? 'Yes' : 'No',
    ])
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(','))
      .join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'api_inventory.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  const digestText = `AI API Visibility Digest\nTotal APIs: ${summary.totalApis}\nNew APIs: ${summary.newThisWeek}\nShadow APIs: ${summary.shadowApis}\nHigh Risk: ${summary.highRisk}\n\nHighlights:\n${apiInventory
    .filter((a) => a.shadowApi)
    .slice(0, 3)
    .map(
      (a) => `- ${a.endpoint} — Shadow API, ${a.risk} Risk, ${a.auth === 'None' ? 'Unauthenticated' : a.auth + ' Auth'}`
    )
    .join('\n')}`

  const copyDigest = async () => {
    try {
      await navigator.clipboard.writeText(digestText)
      setCopied(true)
      setTimeout(() => setCopied(false), 1200)
    } catch (e) {
      console.error('Copy failed', e)
    }
  }

  const toggleConnect = (key) => {
    setConnected((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  // Simulate typing a Splunk API key (click Connect to finish)
  useEffect(() => {
    if (!showSplunkModal) return
    const key = 'sk-demo-1234-ABCD-xyz'
    setApiKeyInput('')
    setTyping(true)
    let i = 0
    const interval = setInterval(() => {
      setApiKeyInput((prev) => prev + key[i])
      i += 1
      if (i >= key.length) {
        clearInterval(interval)
        setTimeout(() => {
          setTyping(false)
          // Wait for user to click Connect
        }, 300)
      }
    }, 45)
    return () => clearInterval(interval)
  }, [showSplunkModal])

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <header className="bg-gray-900 border-b border-gray-800">
        <div className="max-w-6xl mx-auto px-6 py-3 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Barbs API Mapper</h1>
          </div>
          <nav className="flex items-center gap-2">
            <button
              className={`px-3 py-2 rounded ${view === 'dashboard' ? 'bg-blue-600 text-white' : 'bg-gray-800 text-gray-100'}`}
              onClick={() => setView('dashboard')}
            >
              Dashboard
            </button>
            <button
              className={`px-3 py-2 rounded ${view === 'integrations' ? 'bg-blue-600 text-white' : 'bg-gray-800 text-gray-100'}`}
              onClick={() => setView('integrations')}
            >
              Connect Integrations
            </button>
            <button
              className={`px-3 py-2 rounded ${view === 'how' ? 'bg-blue-600 text-white' : 'bg-gray-800 text-gray-100'}`}
              onClick={() => setView('how')}
            >
              How It Works
            </button>
            <button className="px-3 py-2 rounded bg-gray-800 text-gray-100" onClick={() => setShowDigest(true)}>
              Slack Digest
            </button>
            <button className="px-3 py-2 rounded bg-gray-800 text-gray-100" onClick={exportCsv}>
              Export CSV
            </button>
          </nav>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-6">
        {view === 'dashboard' ? (
          <>
            {/* Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              <div className="bg-gray-900 p-4 rounded border border-gray-800">
                <h3 className="text-gray-500 text-sm">Total APIs</h3>
                <p className="text-3xl font-bold">{summary.totalApis}</p>
              </div>
              <div className="bg-gray-900 p-4 rounded border border-gray-800">
                <h3 className="text-gray-500 text-sm">New This Week</h3>
                <p className="text-3xl font-bold">{summary.newThisWeek}</p>
              </div>
              <div className="bg-gray-900 p-4 rounded border border-gray-800">
                <h3 className="text-gray-500 text-sm">Shadow APIs</h3>
                <p className="text-3xl font-bold">{summary.shadowApis}</p>
              </div>
              <div className="bg-gray-900 p-4 rounded border border-gray-800">
                <h3 className="text-gray-500 text-sm">High Risk</h3>
                <p className="text-3xl font-bold">{summary.highRisk}</p>
              </div>
            </div>

            {/* Filters */}
            <div className="flex flex-wrap items-center gap-4 mb-6">
              <input
                type="text"
                placeholder="Search endpoints, method, calls..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="border border-gray-700 bg-gray-900 text-gray-100 rounded px-3 py-2 text-sm w-full sm:w-72"
              />
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  className="h-4 w-4"
                  checked={filterShadow}
                  onChange={() => setFilterShadow(!filterShadow)}
                />
                <span className="text-sm">Shadow APIs only</span>
              </label>
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-600">Risk:</span>
                <select
                  value={filterRisk}
                  onChange={(e) => setFilterRisk(e.target.value)}
                  className="border border-gray-700 bg-gray-900 text-gray-100 rounded px-2 py-1 text-sm"
                >
                  <option>All</option>
                  <option>Low</option>
                  <option>Medium</option>
                  <option>High</option>
                </select>
              </div>
            </div>

            {/* Charts */}
            <div className="mb-6 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              <div className="bg-gray-900 p-4 rounded border border-gray-800 flex flex-col items-center">
                <h3 className="mb-2 font-semibold">Risk Distribution</h3>
                <PieChart width={260} height={200}>
                  <Pie data={chartData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                    {chartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={chartColors[index]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ backgroundColor: '#111827', border: '1px solid #1f2937', color: '#ffffff' }} labelStyle={{ color: '#ffffff' }} itemStyle={{ color: '#ffffff' }} />
                </PieChart>
              </div>
              <div className="bg-gray-900 p-4 rounded border border-gray-800 flex flex-col items-center">
                <h3 className="mb-2 font-semibold">Observed By Integration</h3>
                <PieChart width={260} height={200}>
                  <Pie data={sourceChartData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                    {sourceChartData.map((entry, index) => (
                      <Cell key={`source-cell-${index}`} fill={sourceColorMap[entry.name] || '#9ca3af'} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ backgroundColor: '#111827', border: '1px solid #1f2937', color: '#ffffff' }} labelStyle={{ color: '#ffffff' }} itemStyle={{ color: '#ffffff' }} />
                </PieChart>
              </div>
              <div className="bg-gray-900 p-4 rounded border border-gray-800 flex flex-col items-center">
                <h3 className="mb-2 font-semibold">Active vs Inactive</h3>
                <PieChart width={260} height={200}>
                  <Pie data={activeChartData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                    {activeChartData.map((entry, index) => (
                      <Cell key={`active-cell-${index}`} fill={activeColors[index]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ backgroundColor: '#111827', border: '1px solid #1f2937', color: '#ffffff' }} labelStyle={{ color: '#ffffff' }} itemStyle={{ color: '#ffffff' }} />
                </PieChart>
              </div>
            </div>

            {/* API Types */}
            <div className="mb-6 bg-gray-900 p-4 rounded border border-gray-800">
              <h3 className="mb-3 font-semibold">API Types</h3>
              <BarChart width={520} height={220} data={categoryCounts}>
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                <XAxis dataKey="name" stroke="#9ca3af" tickLine={false} axisLine={{ stroke: '#4b5563' }} />
                <YAxis stroke="#9ca3af" tickLine={false} axisLine={{ stroke: '#4b5563' }} allowDecimals={false} />
                <Tooltip contentStyle={{ backgroundColor: '#111827', border: '1px solid #1f2937', color: '#ffffff' }} labelStyle={{ color: '#ffffff' }} itemStyle={{ color: '#ffffff' }} />
                <Bar dataKey="value" fill="#60a5fa" />
              </BarChart>
            </div>

            {/* API Inventory Table */}
            <div className="bg-gray-900 p-4 rounded border border-gray-800">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold">API Inventory</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full table-auto border-collapse">
                  <thead>
                    <tr className="bg-gray-800 text-left">
                      <th className="px-3 py-2 border border-gray-800">Endpoint</th>
                      <th className="px-3 py-2 border border-gray-800">Method</th>
                      <th className="px-3 py-2 border border-gray-800">Auth</th>
                      <th
                        className="px-3 py-2 border border-gray-800 cursor-pointer select-none"
                        onClick={() => toggleSort('callsPerDay')}
                      >
                        Calls/Day {sortField === 'callsPerDay' ? (sortDir === 'asc' ? '▲' : '▼') : ''}
                      </th>
                      <th
                        className="px-3 py-2 border border-gray-800 cursor-pointer select-none"
                        onClick={() => toggleSort('risk')}
                      >
                        Risk {sortField === 'risk' ? (sortDir === 'asc' ? '▲' : '▼') : ''}
                      </th>
                      <th className="px-3 py-2 border border-gray-800">Shadow API</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredData.map((api) => (
                      <tr
                        key={api.id}
                        className="hover:bg-gray-800 cursor-pointer"
                        onClick={() => setSelectedApi(api)}
                      >
                        <td className="px-3 py-2 border border-gray-800">{api.endpoint}</td>
                        <td className="px-3 py-2 border border-gray-800">{api.method}</td>
                        <td className="px-3 py-2 border border-gray-800">{api.auth}</td>
                        <td className="px-3 py-2 border border-gray-800">{api.callsPerDay}</td>
                        <td className="px-3 py-2 border border-gray-800">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold ${riskColors[api.risk]}`}>
                            {api.risk}
                          </span>
                        </td>
                        <td className="px-3 py-2 border border-gray-800 text-center">{api.shadowApi ? 'Yes' : 'No'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : view === 'integrations' ? (
          <div className="space-y-4">
            <h2 className="text-xl font-bold">Connect Integrations</h2>
            <p className="text-sm text-gray-400">Connect your existing tools.</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {integrationDefs.map((intg) => (
                <div key={intg.key} className="bg-gray-900 p-4 rounded border border-gray-800">
                  <h3 className="font-semibold">{intg.name}</h3>
                  <p className="text-sm text-gray-400">{intg.desc}</p>
                  <div className="mt-2 flex items-center justify-between">
                    <span className={`text-xs px-2 py-0.5 rounded ${connected[intg.key] ? 'bg-emerald-500/20 text-emerald-300' : 'bg-gray-800 text-gray-300'}`}>
                      {connected[intg.key] ? 'Connected' : 'Not connected'}
                    </span>
                    <button
                      className={`px-3 py-1 rounded ${connected[intg.key] ? 'bg-red-500/20 text-red-300' : 'bg-blue-600 text-white hover:bg-blue-700'}`}
                      onClick={() => (intg.key === 'splunk' && !connected[intg.key] ? setShowSplunkModal(true) : toggleConnect(intg.key))}
                    >
                      {connected[intg.key] ? 'Disconnect' : 'Connect'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="bg-gray-900 p-4 rounded border border-gray-800">
              <h3 className="font-semibold mb-2">Runtime Visibility Sources</h3>
              <p className="text-sm text-gray-400 mb-3">These sources give you runtime visibility — i.e., what’s being called in the wild.</p>
              <div className="overflow-x-auto">
                <table className="w-full table-auto border-collapse">
                  <thead>
                    <tr className="bg-gray-800 text-left">
                      <th className="px-3 py-2 border border-gray-800">Source</th>
                      <th className="px-3 py-2 border border-gray-800">What You Get</th>
                      <th className="px-3 py-2 border border-gray-800">Example Insight</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="px-3 py-2 border border-gray-800">Palo Alto / Network Firewalls</td>
                      <td className="px-3 py-2 border border-gray-800">Layer-7 visibility into REST and JSON RPC traffic</td>
                      <td className="px-3 py-2 border border-gray-800">“External IP X hitting /api/v1/user/auth”</td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2 border border-gray-800">CrowdStrike / EDR Telemetry</td>
                      <td className="px-3 py-2 border border-gray-800">Process → network mapping</td>
                      <td className="px-3 py-2 border border-gray-800">“Service A (Python process) sending REST calls to api.internal.local”</td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2 border border-gray-800">Splunk / SIEM</td>
                      <td className="px-3 py-2 border border-gray-800">Unified HTTP logs from proxies, load balancers, and app servers</td>
                      <td className="px-3 py-2 border border-gray-800">“Detected 312 unique API endpoints in 24h window”</td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2 border border-gray-800">Vulnerability Scanners (Tenable/Qualys)</td>
                      <td className="px-3 py-2 border border-gray-800">Web service fingerprinting, known API gateways</td>
                      <td className="px-3 py-2 border border-gray-800">“Port 8443 exposes /openapi.json on host Y”</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <h2 className="text-xl font-bold">How It Works</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-gray-900 p-4 rounded border border-gray-800">
                <h3 className="font-semibold mb-1">Data Sources</h3>
                <ul className="text-sm text-gray-300 space-y-1">
                  <li>- Splunk: HTTP logs and query patterns</li>
                  <li>- CrowdStrike: Endpoint telemetry (process + network)</li>
                  <li>- Firewall/Proxy: Edge traffic and paths</li>
                </ul>
              </div>
              <div className="bg-gray-900 p-4 rounded border border-gray-800">
                <h3 className="font-semibold mb-1">Discovery & Classification</h3>
                <ul className="text-sm text-gray-300 space-y-1">
                  <li>- Extract paths, methods, auth from observed traffic</li>
                  <li>- Label risk (auth, sensitivity, volume)</li>
                  <li>- Detect shadow APIs (un-inventoried endpoints)</li>
                </ul>
              </div>
              <div className="bg-gray-900 p-4 rounded border border-gray-800">
                <h3 className="font-semibold mb-1">Purpose Inference</h3>
                <ul className="text-sm text-gray-300 space-y-1">
                  <li>- Heuristics on endpoint names and auth</li>
                  <li>- Source-of-truth context (e.g., observed via Splunk)</li>
                  <li>- Activity signal (calls/day) and exposure</li>
                </ul>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-gray-900 p-4 rounded border border-gray-800">
                <h3 className="font-semibold mb-1">We will</h3>
                <ul className="list-disc pl-5 text-sm text-gray-300 space-y-1">
                  <li>Identify active APIs actually serving traffic</li>
                  <li>Highlight external exposure and auth anomalies</li>
                  <li>Work with zero developer buy-in</li>
                </ul>
              </div>
              <div className="bg-gray-900 p-4 rounded border border-gray-800">
                <h3 className="font-semibold mb-1">We won't</h3>
                <ul className="list-disc pl-5 text-sm text-gray-300 space-y-1">
                  <li>See dormant APIs (no traffic yet)</li>
                  <li>See dev/staging environments</li>
                  <li>Understand business context or source ownership</li>
                </ul>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Endpoint Modal */}
      <Transition appear show={!!selectedApi} as={Fragment}>
        <Dialog as="div" className="relative z-10" onClose={() => setSelectedApi(null)}>
          <Transition.Child
            as={Fragment}
            enter="ease-out duration-200"
            enterFrom="opacity-0"
            enterTo="opacity-100"
            leave="ease-in duration-150"
            leaveFrom="opacity-100"
            leaveTo="opacity-0"
          >
            <div className="fixed inset-0 bg-black/30" />
          </Transition.Child>

          <div className="fixed inset-0 overflow-y-auto">
            <div className="flex min-h-full items-center justify-center p-4">
              <Transition.Child
                as={Fragment}
                enter="ease-out duration-200"
                enterFrom="opacity-0 scale-95"
                enterTo="opacity-100 scale-100"
                leave="ease-in duration-150"
                leaveFrom="opacity-100 scale-100"
                leaveTo="opacity-0 scale-95"
              >
                <Dialog.Panel className="w-full max-w-lg transform overflow-hidden rounded bg-gray-900 border border-gray-800 p-6 text-left align-middle shadow-xl text-white">
                  {selectedApi && (
                    <>
                      <Dialog.Title className="text-xl font-bold mb-2">{selectedApi.endpoint}</Dialog.Title>
                      <div className="space-y-1 text-sm">
                        <p><span className="font-semibold">Method:</span> {selectedApi.method}</p>
                        <p><span className="font-semibold">Auth:</span> {selectedApi.auth}</p>
                        <p><span className="font-semibold">Calls/Day:</span> {selectedApi.callsPerDay}</p>
                        <p><span className="font-semibold">Risk:</span> {selectedApi.risk}</p>
                        <p><span className="font-semibold">Shadow API:</span> {selectedApi.shadowApi ? 'Yes' : 'No'}</p>
                        <p className="mt-2"><span className="font-semibold">AI Summary:</span> {selectedApi.aiSummary}</p>
                        <p className="mt-2"><span className="font-semibold">AI Purpose:</span> {aiPurpose(selectedApi)}</p>
                      </div>
                      <div className="mt-4 flex justify-end">
                        <button
                          className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
                          onClick={() => setSelectedApi(null)}
                        >
                          Close
                        </button>
                      </div>
                    </>
                  )}
                </Dialog.Panel>
              </Transition.Child>
            </div>
          </div>
        </Dialog>
      </Transition>

      {/* Slack Digest Modal */}
      <Transition appear show={showDigest} as={Fragment}>
        <Dialog as="div" className="relative z-10" onClose={() => setShowDigest(false)}>
          <Transition.Child
            as={Fragment}
            enter="ease-out duration-200"
            enterFrom="opacity-0"
            enterTo="opacity-100"
            leave="ease-in duration-150"
            leaveFrom="opacity-100"
            leaveTo="opacity-0"
          >
            <div className="fixed inset-0 bg-black/30" />
          </Transition.Child>

          <div className="fixed inset-0 overflow-y-auto">
            <div className="flex min-h-full items-center justify-center p-4">
              <Transition.Child
                as={Fragment}
                enter="ease-out duration-200"
                enterFrom="opacity-0 scale-95"
                enterTo="opacity-100 scale-100"
                leave="ease-in duration-150"
                leaveFrom="opacity-100 scale-100"
                leaveTo="opacity-0 scale-95"
              >
                <Dialog.Panel className="w-full max-w-lg transform overflow-hidden rounded bg-gray-900 border border-gray-800 p-6 text-left align-middle shadow-xl text-white">
                  <Dialog.Title className="text-xl font-bold mb-2">Slack Digest Preview</Dialog.Title>
                  <pre className="font-mono text-sm whitespace-pre-wrap">{digestText}</pre>
                  <div className="mt-4 flex justify-end gap-2">
                    <button
                      className="px-3 py-2 rounded bg-gray-800 text-gray-100"
                      onClick={copyDigest}
                    >
                      {copied ? 'Copied!' : 'Copy to clipboard'}
                    </button>
                    <button
                      className="px-3 py-2 rounded bg-blue-600 text-white hover:bg-blue-700"
                      onClick={() => setShowDigest(false)}
                    >
                      Close
                    </button>
                  </div>
                </Dialog.Panel>
              </Transition.Child>
            </div>
          </div>
        </Dialog>
      </Transition>

      {/* Splunk Connect Modal (typing simulation) */}
      <Transition appear show={showSplunkModal} as={Fragment}>
        <Dialog as="div" className="relative z-10" onClose={() => setShowSplunkModal(false)}>
          <Transition.Child
            as={Fragment}
            enter="ease-out duration-200"
            enterFrom="opacity-0"
            enterTo="opacity-100"
            leave="ease-in duration-150"
            leaveFrom="opacity-100"
            leaveTo="opacity-0"
          >
            <div className="fixed inset-0 bg-black/30" />
          </Transition.Child>

          <div className="fixed inset-0 overflow-y-auto">
            <div className="flex min-h-full items-center justify-center p-4">
              <Transition.Child
                as={Fragment}
                enter="ease-out duration-200"
                enterFrom="opacity-0 scale-95"
                enterTo="opacity-100 scale-100"
                leave="ease-in duration-150"
                leaveFrom="opacity-100 scale-100"
                leaveTo="opacity-0 scale-95"
              >
                <Dialog.Panel className="w-full max-w-md transform overflow-hidden rounded bg-gray-900 border border-gray-800 p-6 text-left align-middle shadow-xl text-white">
                  <Dialog.Title className="text-xl font-bold mb-2">Connect Splunk</Dialog.Title>
                  <label className="text-sm text-gray-400">API Key</label>
                  <input
                    type="text"
                    readOnly
                    value={apiKeyInput}
                    className="mt-1 w-full rounded border border-gray-700 bg-gray-950 text-gray-100 px-3 py-2 text-sm"
                  />
                  <p className="text-xs text-gray-500 mt-2">{typing ? 'Typing...' : 'Click Connect to finish.'}</p>
                  <div className="mt-4 flex justify-end gap-2">
                    <button className="px-3 py-2 rounded bg-gray-800 text-gray-100" onClick={() => setShowSplunkModal(false)}>
                      Cancel
                    </button>
                    <button className="px-3 py-2 rounded bg-blue-600 text-white disabled:opacity-50" disabled={typing} onClick={() => { setConnected((p) => ({...p, splunk: true})); setShowSplunkModal(false) }}>
                      Connect
                    </button>
                  </div>
                </Dialog.Panel>
              </Transition.Child>
            </div>
          </div>
        </Dialog>
      </Transition>
    </div>
  )
}

export default App

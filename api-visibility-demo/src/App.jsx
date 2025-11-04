import { useMemo, useState, Fragment } from 'react'
import { Dialog, Transition } from '@headlessui/react'
import { PieChart, Pie, Cell, Tooltip } from 'recharts'

function App() {
  // Sample data (simulated)
  const summary = {
    totalApis: 73,
    newThisWeek: 12,
    shadowApis: 3,
    highRisk: 5,
  }

  const apiInventory = [
    {
      id: 1,
      endpoint: '/api/v1/users',
      method: 'GET',
      auth: 'Token',
      callsPerDay: 42,
      risk: 'Medium',
      shadowApi: false,
      aiSummary: 'Handles user data, authenticated with token.',
    },
    {
      id: 2,
      endpoint: '/internal/test/v2',
      method: 'POST',
      auth: 'None',
      callsPerDay: 0,
      risk: 'High',
      shadowApi: true,
      aiSummary: 'Undocumented endpoint, high-risk, unauthenticated.',
    },
    {
      id: 3,
      endpoint: '/api/v1/orders',
      method: 'POST',
      auth: 'Token',
      callsPerDay: 10,
      risk: 'Low',
      shadowApi: false,
      aiSummary: 'Handles orders, authenticated.',
    },
  ]

  const riskColors = {
    Low: 'bg-green-100 text-green-800',
    Medium: 'bg-yellow-100 text-yellow-800',
    High: 'bg-red-100 text-red-800',
  }

  const [selectedApi, setSelectedApi] = useState(null)
  const [filterShadow, setFilterShadow] = useState(false)
  const [filterRisk, setFilterRisk] = useState('All')

  const filteredData = useMemo(() => {
    return apiInventory.filter((api) => {
      if (filterShadow && !api.shadowApi) return false
      if (filterRisk !== 'All' && api.risk !== filterRisk) return false
      return true
    })
  }, [filterShadow, filterRisk])

  const chartData = useMemo(
    () => [
      { name: 'Low', value: apiInventory.filter((a) => a.risk === 'Low').length },
      { name: 'Medium', value: apiInventory.filter((a) => a.risk === 'Medium').length },
      { name: 'High', value: apiInventory.filter((a) => a.risk === 'High').length },
    ],
    []
  )
  const chartColors = ['#86efac', '#fde68a', '#f87171']

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b">
        <div className="max-w-6xl mx-auto px-6 py-4">
          <h1 className="text-2xl font-bold">AI API Visibility Assistant</h1>
          <p className="text-sm text-gray-500">Demo — simulated data, no real integrations</p>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-6">
        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white p-4 rounded shadow">
            <h3 className="text-gray-500 text-sm">Total APIs</h3>
            <p className="text-3xl font-bold">{summary.totalApis}</p>
          </div>
          <div className="bg-white p-4 rounded shadow">
            <h3 className="text-gray-500 text-sm">New This Week</h3>
            <p className="text-3xl font-bold">{summary.newThisWeek}</p>
          </div>
          <div className="bg-white p-4 rounded shadow">
            <h3 className="text-gray-500 text-sm">Shadow APIs</h3>
            <p className="text-3xl font-bold">{summary.shadowApis}</p>
          </div>
          <div className="bg-white p-4 rounded shadow">
            <h3 className="text-gray-500 text-sm">High Risk</h3>
            <p className="text-3xl font-bold">{summary.highRisk}</p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-4 mb-6">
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
              className="border rounded px-2 py-1 text-sm"
            >
              <option>All</option>
              <option>Low</option>
              <option>Medium</option>
              <option>High</option>
            </select>
          </div>
        </div>

        {/* Risk Distribution Chart */}
        <div className="mb-6 bg-white p-4 rounded shadow flex justify-center">
          <PieChart width={260} height={200}>
            <Pie data={chartData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
              {chartData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={chartColors[index]} />
              ))}
            </Pie>
            <Tooltip />
          </PieChart>
        </div>

        {/* API Inventory Table */}
        <div className="bg-white p-4 rounded shadow">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold">API Inventory</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full table-auto border-collapse">
              <thead>
                <tr className="bg-gray-100 text-left">
                  <th className="px-3 py-2 border">Endpoint</th>
                  <th className="px-3 py-2 border">Method</th>
                  <th className="px-3 py-2 border">Auth</th>
                  <th className="px-3 py-2 border">Calls/Day</th>
                  <th className="px-3 py-2 border">Risk</th>
                  <th className="px-3 py-2 border">Shadow API</th>
                </tr>
              </thead>
              <tbody>
                {filteredData.map((api) => (
                  <tr
                    key={api.id}
                    className="hover:bg-gray-50 cursor-pointer"
                    onClick={() => setSelectedApi(api)}
                  >
                    <td className="px-3 py-2 border">{api.endpoint}</td>
                    <td className="px-3 py-2 border">{api.method}</td>
                    <td className="px-3 py-2 border">{api.auth}</td>
                    <td className="px-3 py-2 border">{api.callsPerDay}</td>
                    <td className="px-3 py-2 border">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold ${riskColors[api.risk]}`}>
                        {api.risk}
                      </span>
                    </td>
                    <td className="px-3 py-2 border text-center">{api.shadowApi ? 'Yes' : 'No'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Slack Digest Preview */}
        <div className="bg-gray-100 p-4 rounded shadow mt-6">
          <h3 className="font-bold mb-2">Slack Digest Preview</h3>
          <pre className="font-mono text-sm whitespace-pre-wrap">{`AI API Visibility Digest
Total APIs: ${summary.totalApis}
New APIs: ${summary.newThisWeek}
Shadow APIs: ${summary.shadowApis}
High Risk: ${summary.highRisk}

Highlights:
- /internal/test/v2 — Shadow API, High Risk, Unauthenticated
- /api/v1/users — Medium Risk, Token Auth`}</pre>
        </div>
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
                <Dialog.Panel className="w-full max-w-lg transform overflow-hidden rounded bg-white p-6 text-left align-middle shadow-xl">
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
    </div>
  )
}

export default App

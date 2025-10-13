import './index.css'

function App() {
  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <header className="border-b bg-white">
        <div className="mx-auto max-w-7xl px-4 py-3 flex items-center justify-between">
          <div className="font-semibold">Social Business Network</div>
          <nav className="space-x-4 text-sm">
            <a href="#" className="hover:underline">Directory</a>
            <a href="#" className="hover:underline">CRM</a>
            <a href="#" className="hover:underline">Projects</a>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <section className="md:col-span-2 space-y-4">
            <div className="rounded-lg border bg-white p-4">
              <h2 className="font-semibold mb-2">Feed</h2>
              <p className="text-sm text-gray-600">Your professional updates will appear here.</p>
            </div>
            <div className="rounded-lg border bg-white p-4">
              <h2 className="font-semibold mb-2">Analytics</h2>
              <p className="text-sm text-gray-600">Charts and KPIs.</p>
            </div>
          </section>
          <aside className="space-y-4">
            <div className="rounded-lg border bg-white p-4">
              <h3 className="font-semibold mb-2">Quick Actions</h3>
              <div className="flex flex-col gap-2 text-sm">
                <button className="rounded bg-blue-600 text-white px-3 py-2">New Post</button>
                <button className="rounded border px-3 py-2">Create Company</button>
              </div>
            </div>
            <div className="rounded-lg border bg-white p-4">
              <h3 className="font-semibold mb-2">Recent Activity</h3>
              <ul className="text-sm text-gray-600 list-disc pl-5">
                <li>Seed users and company created</li>
                <li>One post seeded</li>
              </ul>
            </div>
          </aside>
        </div>
      </main>
    </div>
  )
}

export default App

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export default function InvoicesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Invoices</h1>
        <p className="text-gray-600">Create and manage your invoices.</p>
      </div>
      <Card>
        <CardHeader><CardTitle>Invoice Management</CardTitle></CardHeader>
        <CardContent>
          <div className="text-center py-12">
            <p className="text-gray-500">Invoice management coming soon...</p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
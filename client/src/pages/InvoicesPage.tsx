import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { DollarSign, Plus, FileText, Clock, CheckCircle, XCircle } from 'lucide-react';

const InvoicesPage: React.FC = () => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold text-foreground">Invoices</h1>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Create Invoice
        </Button>
      </div>

      {/* Invoice Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-2xl font-bold">24</p>
              <p className="text-sm text-muted-foreground">Total Invoices</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-2xl font-bold text-green-600">$125K</p>
              <p className="text-sm text-muted-foreground">Paid</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-2xl font-bold text-yellow-600">$15K</p>
              <p className="text-sm text-muted-foreground">Pending</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-2xl font-bold text-red-600">$5K</p>
              <p className="text-sm text-muted-foreground">Overdue</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Invoices */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Invoices</CardTitle>
          <CardDescription>
            Your latest billing activity
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div className="flex items-center space-x-4">
                <div className="h-12 w-12 bg-green-100 rounded-lg flex items-center justify-center">
                  <CheckCircle className="h-6 w-6 text-green-600" />
                </div>
                <div>
                  <h3 className="font-semibold">INV-2024-002</h3>
                  <p className="text-sm text-muted-foreground">Mobile app development - Phase 1</p>
                  <p className="text-sm text-muted-foreground">BigCorp Industries</p>
                </div>
              </div>
              <div className="text-right">
                <p className="font-semibold">$16,500</p>
                <p className="text-sm text-green-600">Paid</p>
                <p className="text-xs text-muted-foreground">Jan 28, 2024</p>
              </div>
            </div>

            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div className="flex items-center space-x-4">
                <div className="h-12 w-12 bg-yellow-100 rounded-lg flex items-center justify-center">
                  <Clock className="h-6 w-6 text-yellow-600" />
                </div>
                <div>
                  <h3 className="font-semibold">INV-2024-001</h3>
                  <p className="text-sm text-muted-foreground">Q1 2024 consulting services</p>
                  <p className="text-sm text-muted-foreground">BigCorp Industries</p>
                </div>
              </div>
              <div className="text-right">
                <p className="font-semibold">$27,500</p>
                <p className="text-sm text-yellow-600">Sent</p>
                <p className="text-xs text-muted-foreground">Due: Feb 15, 2024</p>
              </div>
            </div>

            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div className="flex items-center space-x-4">
                <div className="h-12 w-12 bg-gray-100 rounded-lg flex items-center justify-center">
                  <FileText className="h-6 w-6 text-gray-600" />
                </div>
                <div>
                  <h3 className="font-semibold">INV-2024-003</h3>
                  <p className="text-sm text-muted-foreground">Corporate event catering - March 2024</p>
                  <p className="text-sm text-muted-foreground">Events Plus</p>
                </div>
              </div>
              <div className="text-right">
                <p className="font-semibold">$5,500</p>
                <p className="text-sm text-gray-600">Draft</p>
                <p className="text-xs text-muted-foreground">Due: Feb 28, 2024</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default InvoicesPage;
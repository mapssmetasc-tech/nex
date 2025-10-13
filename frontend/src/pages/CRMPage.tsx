import { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Plus, Search } from 'lucide-react';
import { crmAPI } from '@/lib/api';
import { useCompanyStore } from '@/store/companyStore';
import { useToast } from '@/hooks/useToast';
import { formatCurrency } from '@/lib/utils';

interface Contact {
  id: number;
  name: string;
  email?: string;
  phone?: string;
  status: string;
  value?: number;
  companyName?: string;
}

const statusColors = {
  lead: 'bg-blue-100 text-blue-800',
  qualified: 'bg-purple-100 text-purple-800',
  proposal: 'bg-yellow-100 text-yellow-800',
  negotiation: 'bg-orange-100 text-orange-800',
  closed: 'bg-green-100 text-green-800',
};

export default function CRMPage() {
  const { currentCompany } = useCompanyStore();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [pipeline, setPipeline] = useState<Record<string, Contact[]>>({});
  const [view, setView] = useState<'list' | 'pipeline'>('list');
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (currentCompany) {
      loadData();
    }
  }, [currentCompany]);

  const loadData = async () => {
    if (!currentCompany) return;

    try {
      const [contactsRes, pipelineRes] = await Promise.all([
        crmAPI.getContacts({ company_id: currentCompany.id }),
        crmAPI.getPipeline(currentCompany.id),
      ]);
      setContacts(contactsRes.data.contacts);
      setPipeline(pipelineRes.data.pipeline);
    } catch (error) {
      console.error('Error loading CRM data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (!currentCompany) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <p className="text-muted-foreground">
            Please select or create a company to use CRM features.
          </p>
        </CardContent>
      </Card>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-lg">Loading CRM...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">CRM</h1>
          <p className="text-muted-foreground">
            Manage your contacts and sales pipeline
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant={view === 'list' ? 'default' : 'outline'}
            onClick={() => setView('list')}
          >
            List View
          </Button>
          <Button
            variant={view === 'pipeline' ? 'default' : 'outline'}
            onClick={() => setView('pipeline')}
          >
            Pipeline View
          </Button>
          <Button onClick={() => setShowAddModal(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Add Contact
          </Button>
        </div>
      </div>

      {view === 'list' ? (
        <>
          <Card>
            <CardContent className="pt-6">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                <Input placeholder="Search contacts..." className="pl-10" />
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-4">
            {contacts.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <p className="text-muted-foreground">
                    No contacts yet. Add your first contact to get started.
                  </p>
                </CardContent>
              </Card>
            ) : (
              contacts.map((contact) => (
                <Card key={contact.id}>
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="text-lg">{contact.name}</CardTitle>
                        <CardDescription>
                          {contact.companyName && `${contact.companyName} • `}
                          {contact.email}
                        </CardDescription>
                      </div>
                      <span
                        className={`px-2 py-1 text-xs rounded ${
                          statusColors[contact.status as keyof typeof statusColors]
                        }`}
                      >
                        {contact.status}
                      </span>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between">
                      <div className="text-sm text-muted-foreground">
                        {contact.phone}
                      </div>
                      {contact.value && (
                        <div className="font-semibold text-green-600">
                          {formatCurrency(contact.value)}
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </>
      ) : (
        <div className="grid gap-4 md:grid-cols-5">
          {['lead', 'qualified', 'proposal', 'negotiation', 'closed'].map((status) => (
            <div key={status} className="space-y-4">
              <div className="font-semibold capitalize">{status}</div>
              <div className="space-y-2">
                {pipeline[status]?.length === 0 ? (
                  <Card>
                    <CardContent className="py-8 text-center text-sm text-muted-foreground">
                      No contacts
                    </CardContent>
                  </Card>
                ) : (
                  pipeline[status]?.map((contact) => (
                    <Card key={contact.id} className="cursor-pointer hover:shadow-md">
                      <CardHeader className="pb-3">
                        <CardTitle className="text-sm">{contact.name}</CardTitle>
                        {contact.value && (
                          <CardDescription className="text-green-600 font-semibold">
                            {formatCurrency(contact.value)}
                          </CardDescription>
                        )}
                      </CardHeader>
                    </Card>
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

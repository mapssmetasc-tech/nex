import { create } from 'zustand';

interface Company {
  id: number;
  name: string;
  slug: string;
  industry?: string;
  logo?: string;
  verified: boolean;
}

interface CompanyState {
  companies: Company[];
  currentCompany: Company | null;
  setCompanies: (companies: Company[]) => void;
  setCurrentCompany: (company: Company | null) => void;
  addCompany: (company: Company) => void;
}

export const useCompanyStore = create<CompanyState>((set) => ({
  companies: [],
  currentCompany: null,
  setCompanies: (companies) => set({ companies }),
  setCurrentCompany: (company) => set({ currentCompany: company }),
  addCompany: (company) => set((state) => ({
    companies: [...state.companies, company],
  })),
}));

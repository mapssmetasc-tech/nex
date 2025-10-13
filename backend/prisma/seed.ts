import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  // Users
  const passwordHash = await bcrypt.hash('Password123!', 10);
  const [admin, owner, user] = await Promise.all([
    prisma.user.upsert({
      where: { email: 'admin@example.com' },
      update: {},
      create: { email: 'admin@example.com', passwordHash, role: 'SUPER_ADMIN', isVerified: true },
    }),
    prisma.user.upsert({
      where: { email: 'owner@acme.com' },
      update: {},
      create: { email: 'owner@acme.com', passwordHash, role: 'BUSINESS_OWNER', isVerified: true },
    }),
    prisma.user.upsert({
      where: { email: 'user@example.com' },
      update: {},
      create: { email: 'user@example.com', passwordHash, role: 'INDIVIDUAL', isVerified: true },
    }),
  ]);

  // Company
  const acme = await prisma.company.upsert({
    where: { id: 'seed-acme' },
    update: {},
    create: {
      id: 'seed-acme',
      ownerId: owner.id,
      name: 'Acme Corp',
      description: 'Innovative solutions across industries',
      industry: 'Technology',
      location: 'San Francisco, CA',
      verified: true,
    },
  });

  // Listing
  await prisma.businessListing.upsert({
    where: { companyId: acme.id },
    update: {},
    create: {
      companyId: acme.id,
      category: 'Software',
      services: { items: ['Consulting', 'Custom Development'] },
      contactInfo: { phone: '+1-555-123-4567', email: 'contact@acme.com' },
      rating: 4.5,
      reviewsCount: 2,
      location: 'San Francisco, CA',
      priceRange: '$$'
    },
  });

  // CRM Contacts
  await prisma.crmContact.createMany({
    data: [
      { companyId: acme.id, name: 'Jane Client', email: 'jane@client.com', status: 'Lead', source: 'Website' },
      { companyId: acme.id, name: 'Bob Buyer', email: 'bob@buyer.com', status: 'Prospect', source: 'Referral' },
    ],
    skipDuplicates: true,
  });

  // Project and tasks
  const proj = await prisma.project.create({ data: { companyId: acme.id, name: 'Website Revamp', status: 'in_progress' } });
  await prisma.projectTask.createMany({
    data: [
      { projectId: proj.id, title: 'Design landing page', assigneeId: owner.id, status: 'in_progress' },
      { projectId: proj.id, title: 'Build components', assigneeId: user.id, status: 'todo' },
    ],
  });

  // Invoices
  const [contact] = await prisma.crmContact.findMany({ where: { companyId: acme.id }, take: 1 });
  if (contact) {
    await prisma.invoice.create({ data: { companyId: acme.id, contactId: contact.id, amount: 2500, status: 'unpaid' } });
  }

  // Posts
  await prisma.post.create({ data: { userId: owner.id, companyId: acme.id, content: 'We are excited to launch our new product!' } });

  console.log('Seed completed');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
}).finally(async () => {
  await prisma.$disconnect();
});

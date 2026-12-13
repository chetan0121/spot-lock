import 'dotenv/config'
import { prisma } from '../src/utils/prisma.ts'
import { seedAdmin } from '../src/utils/seed-admin.ts'

const name = process.env.ADMIN_NAME ?? 'Admin'
const email = process.env.ADMIN_EMAIL
const password = process.env.ADMIN_PASSWORD

if (!email || !password) {
  console.error('ADMIN_EMAIL and ADMIN_PASSWORD must be set to run the admin seed.')
  process.exit(1)
}

try {
  await seedAdmin({ prisma, name, email, password })
  console.log(`Admin seed completed for ${email.trim().toLowerCase()}.`)
} finally {
  await prisma.$disconnect()
}

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

// GET - Fetch all active shortcuts
export async function GET() {
  try {
    const shortcuts = await prisma.shortcut.findMany({
      where: {
        isActive: true,
      },
      orderBy: {
        name: 'asc',
      },
    })

    return NextResponse.json(
      shortcuts.map((shortcut) => ({
        id: shortcut.id,
        name: shortcut.name,
        amount: shortcut.amount.toNumber(),
        isActive: shortcut.isActive,
        createdAt: shortcut.createdAt.toISOString(),
        updatedAt: shortcut.updatedAt.toISOString(),
      }))
    )
  } catch (error) {
    console.error('Error fetching shortcuts:', error)
    return NextResponse.json(
      { error: 'Failed to fetch shortcuts' },
      { status: 500 }
    )
  }
}

// POST - Create a new shortcut
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { name, amount } = body

    if (!name || !amount) {
      return NextResponse.json(
        { error: 'Name and amount are required' },
        { status: 400 }
      )
    }

    const shortcut = await prisma.shortcut.create({
      data: {
        name: name.trim(),
        amount: parseFloat(amount),
        isActive: true,
      },
    })

    return NextResponse.json({
      id: shortcut.id,
      name: shortcut.name,
      amount: shortcut.amount.toNumber(),
      isActive: shortcut.isActive,
      createdAt: shortcut.createdAt.toISOString(),
      updatedAt: shortcut.updatedAt.toISOString(),
    })
  } catch (error) {
    console.error('Error creating shortcut:', error)
    return NextResponse.json(
      { error: 'Failed to create shortcut' },
      { status: 500 }
    )
  }
}


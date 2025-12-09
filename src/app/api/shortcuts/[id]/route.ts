import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

// PUT - Update a shortcut
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const body = await request.json()
    const { name, amount, isActive } = body

    if (!name || amount === undefined) {
      return NextResponse.json(
        { error: 'Name and amount are required' },
        { status: 400 }
      )
    }

    const shortcut = await prisma.shortcut.update({
      where: { id },
      data: {
        name: name.trim(),
        amount: parseFloat(amount),
        isActive: isActive !== undefined ? isActive : true,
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
    console.error('Error updating shortcut:', error)
    return NextResponse.json(
      { error: 'Failed to update shortcut' },
      { status: 500 }
    )
  }
}

// DELETE - Delete a shortcut (soft delete by setting isActive to false)
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params

    const shortcut = await prisma.shortcut.update({
      where: { id },
      data: {
        isActive: false,
      },
    })

    return NextResponse.json({
      id: shortcut.id,
      name: shortcut.name,
      amount: shortcut.amount.toNumber(),
      isActive: shortcut.isActive,
    })
  } catch (error) {
    console.error('Error deleting shortcut:', error)
    return NextResponse.json(
      { error: 'Failed to delete shortcut' },
      { status: 500 }
    )
  }
}


'use client'

import { useState, useEffect } from 'react'
import { Plus, Edit2, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

interface Shortcut {
  id: string
  name: string
  amount: number
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export default function ShortcutsManager() {
  const [shortcuts, setShortcuts] = useState<Shortcut[]>([])
  const [loading, setLoading] = useState(true)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingShortcut, setEditingShortcut] = useState<Shortcut | null>(null)
  const [formData, setFormData] = useState({ name: '', amount: '' })

  const fetchShortcuts = async () => {
    try {
      const response = await fetch('/api/shortcuts')
      if (response.ok) {
        const contentType = response.headers.get('content-type')
        if (contentType && contentType.includes('application/json')) {
          const data = await response.json()
          setShortcuts(data)
        } else {
          console.error('Response is not JSON')
        }
      } else {
        const text = await response.text()
        console.error('Failed to fetch shortcuts:', text)
      }
    } catch (error) {
      console.error('Error fetching shortcuts:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchShortcuts()
  }, [])

  const handleOpenDialog = (shortcut?: Shortcut) => {
    if (shortcut) {
      setEditingShortcut(shortcut)
      setFormData({ name: shortcut.name, amount: shortcut.amount.toString() })
    } else {
      setEditingShortcut(null)
      setFormData({ name: '', amount: '' })
    }
    setIsDialogOpen(true)
  }

  const handleCloseDialog = () => {
    setIsDialogOpen(false)
    setEditingShortcut(null)
    setFormData({ name: '', amount: '' })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.name || !formData.amount) {
      alert('Please fill in all fields')
      return
    }

    try {
      const url = editingShortcut
        ? `/api/shortcuts/${editingShortcut.id}`
        : '/api/shortcuts'
      const method = editingShortcut ? 'PUT' : 'POST'

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: formData.name,
          amount: parseFloat(formData.amount),
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to save shortcut')
      }

      handleCloseDialog()
      fetchShortcuts()
    } catch (error) {
      console.error('Error saving shortcut:', error)
      alert('Failed to save shortcut. Please try again.')
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this shortcut?')) {
      return
    }

    try {
      const response = await fetch(`/api/shortcuts/${id}`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        throw new Error('Failed to delete shortcut')
      }

      fetchShortcuts()
    } catch (error) {
      console.error('Error deleting shortcut:', error)
      alert('Failed to delete shortcut. Please try again.')
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Shortcuts</CardTitle>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button onClick={() => handleOpenDialog()} size="sm">
                <Plus className="mr-2 h-4 w-4" />
                Add Shortcut
              </Button>
            </DialogTrigger>
            <DialogContent>
              <form onSubmit={handleSubmit}>
                <DialogHeader>
                  <DialogTitle>
                    {editingShortcut ? 'Edit Shortcut' : 'Add New Shortcut'}
                  </DialogTitle>
                  <DialogDescription>
                    Create a shortcut for quick amount entry. For example: &quot;Tea - 100&quot;
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">Name</Label>
                    <Input
                      id="name"
                      value={formData.name}
                      onChange={(e) =>
                        setFormData({ ...formData, name: e.target.value })
                      }
                      placeholder="e.g., Tea, Coffee, Snacks"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="amount">Amount (RS)</Label>
                    <Input
                      id="amount"
                      type="number"
                      step="0.01"
                      value={formData.amount}
                      onChange={(e) =>
                        setFormData({ ...formData, amount: e.target.value })
                      }
                      placeholder="100.00"
                      required
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={handleCloseDialog}>
                    Cancel
                  </Button>
                  <Button type="submit">
                    {editingShortcut ? 'Update' : 'Create'}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="text-center py-4">Loading shortcuts...</div>
        ) : shortcuts.length === 0 ? (
          <div className="text-center py-4 text-muted-foreground">
            No shortcuts yet. Create one to get started!
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shortcuts.map((shortcut) => (
                <TableRow key={shortcut.id}>
                  <TableCell className="font-medium">{shortcut.name}</TableCell>
                  <TableCell>RS {shortcut.amount.toFixed(2)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleOpenDialog(shortcut)}
                      >
                        <Edit2 className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(shortcut.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}


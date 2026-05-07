'use client'

import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import * as z from 'zod'
import { format } from 'date-fns'
import { Calendar as CalendarIcon, Check, Users, User } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Calendar } from '@/components/ui/calendar'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

const billSchema = z.object({
  consumerId: z.string().min(1, 'Consumer is required'),
  mealType: z.enum(['BREAKFAST', 'LUNCH', 'DINNER'], {
    message: 'Meal type is required',
  }),
  amount: z.string().min(1, 'Amount is required').refine(
    (val) => !isNaN(Number(val)) && Number(val) > 0,
    'Amount must be a positive number'
  ),
  date: z.date({
    message: 'Date is required',
  }),
})

type BillFormData = z.infer<typeof billSchema>

interface Consumer {
  id: string
  name: string
  email?: string
  phone?: string
  isActive: boolean
}

interface BillData {
  id: string
  consumerId: string
  consumer?: Consumer
  mealType: 'BREAKFAST' | 'LUNCH' | 'DINNER'
  amount: number
  date: string
}

const MEAL_TYPES = [
  { value: 'BREAKFAST', label: 'Breakfast' },
  { value: 'LUNCH', label: 'Lunch' },
  { value: 'DINNER', label: 'Dinner' },
]

interface BillFormProps {
  onSubmit: () => void
  initialData?: BillData
  isEditing?: boolean
}

interface Shortcut {
  id: string
  name: string
  amount: number
}

export default function BillForm({ onSubmit, initialData, isEditing = false }: BillFormProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [showConfirmation, setShowConfirmation] = useState(false)
  const [pendingData, setPendingData] = useState<BillFormData | null>(null)
  const [consumers, setConsumers] = useState<Consumer[]>([])
  const [mealTypeKey, setMealTypeKey] = useState(0)
  const [shortcuts, setShortcuts] = useState<Shortcut[]>([])

  // Split bill state
  const [splitMode, setSplitMode] = useState(false)
  const [selectedConsumerIds, setSelectedConsumerIds] = useState<string[]>([])
  const [consumerPickerOpen, setConsumerPickerOpen] = useState(false)
  const [splitConsumerError, setSplitConsumerError] = useState('')

  const form = useForm<BillFormData>({
    resolver: zodResolver(billSchema),
    mode: 'onChange',
    defaultValues: initialData
      ? {
          consumerId: initialData.consumerId || initialData.consumer?.id || '',
          mealType: initialData.mealType,
          amount: initialData.amount.toString(),
          date: new Date(initialData.date),
        }
      : {
          consumerId: '',
          mealType: undefined,
          amount: '',
          date: new Date(),
        },
  })

  // Keep RHF consumerId in sync so zod validation passes in split mode
  useEffect(() => {
    if (splitMode) {
      form.setValue('consumerId', selectedConsumerIds[0] ?? '', { shouldValidate: false })
      if (selectedConsumerIds.length > 0) setSplitConsumerError('')
    }
  }, [splitMode, selectedConsumerIds, form])

  const watchedAmount = form.watch('amount')
  const totalAmount = parseFloat(watchedAmount || '0')
  const perPerson = selectedConsumerIds.length > 0 && totalAmount > 0
    ? totalAmount / selectedConsumerIds.length
    : 0

  useEffect(() => {
    const fetchConsumers = async () => {
      try {
        const response = await fetch('/api/consumers?isActive=true')
        if (response.ok) {
          const data = await response.json()
          setConsumers(data)
        }
      } catch (error) {
        console.error('Error fetching consumers:', error)
      }
    }
    fetchConsumers()
  }, [])

  useEffect(() => {
    const fetchShortcuts = async () => {
      try {
        const response = await fetch('/api/shortcuts')
        if (response.ok) {
          const contentType = response.headers.get('content-type')
          if (contentType && contentType.includes('application/json')) {
            const data = await response.json()
            setShortcuts(data)
          }
        }
      } catch (error) {
        console.error('Error fetching shortcuts:', error)
      }
    }
    fetchShortcuts()
  }, [])

  const toggleConsumer = (id: string) => {
    setSelectedConsumerIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    )
  }

  const handleFormSubmit = (data: BillFormData) => {
    if (splitMode && selectedConsumerIds.length < 2) {
      setSplitConsumerError('Select at least 2 consumers to split the bill.')
      return
    }
    setSplitConsumerError('')
    setPendingData(data)
    setShowConfirmation(true)
  }

  const handleConfirmSubmit = async () => {
    if (!pendingData) return

    setIsLoading(true)
    setShowConfirmation(false)

    const dateString = `${pendingData.date.getFullYear()}-${String(pendingData.date.getMonth() + 1).padStart(2, '0')}-${String(pendingData.date.getDate()).padStart(2, '0')}`

    try {
      if (splitMode) {
        const splitAmount = parseFloat((totalAmount / selectedConsumerIds.length).toFixed(2))
        await Promise.all(
          selectedConsumerIds.map(consumerId =>
            fetch('/api/bills', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                consumerId,
                mealType: pendingData.mealType,
                amount: splitAmount,
                date: dateString,
              }),
            }).then(r => { if (!r.ok) throw new Error('Failed to save bill') })
          )
        )
        form.reset({ consumerId: '', mealType: undefined, amount: '', date: new Date() })
        setMealTypeKey(prev => prev + 1)
        setSelectedConsumerIds([])
      } else {
        const url = isEditing ? `/api/bills/${initialData?.id}` : '/api/bills'
        const method = isEditing ? 'PUT' : 'POST'

        const response = await fetch(url, {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            consumerId: pendingData.consumerId,
            mealType: pendingData.mealType,
            amount: parseFloat(pendingData.amount),
            date: dateString,
          }),
        })

        if (!response.ok) throw new Error('Failed to save bill')

        if (!isEditing) {
          form.reset({ consumerId: '', mealType: undefined, amount: '', date: new Date() })
          setMealTypeKey(prev => prev + 1)
        }
      }

      onSubmit()
      setPendingData(null)
    } catch (error) {
      console.error('Error saving bill:', error)
      alert('Failed to save bill. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleCancelConfirmation = () => {
    setShowConfirmation(false)
    setPendingData(null)
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>{isEditing ? 'Edit Bill' : 'Add New Bill'}</CardTitle>
          {!isEditing && (
            <div className="flex rounded-lg border overflow-hidden">
              <button
                type="button"
                onClick={() => setSplitMode(false)}
                className={cn(
                  'flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium transition-colors',
                  !splitMode
                    ? 'bg-foreground text-background'
                    : 'bg-background text-muted-foreground hover:text-foreground'
                )}
              >
                <User className="h-3.5 w-3.5" />
                Single
              </button>
              <button
                type="button"
                onClick={() => setSplitMode(true)}
                className={cn(
                  'flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium transition-colors',
                  splitMode
                    ? 'bg-foreground text-background'
                    : 'bg-background text-muted-foreground hover:text-foreground'
                )}
              >
                <Users className="h-3.5 w-3.5" />
                Split
              </button>
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleFormSubmit)} className="space-y-4">

            {/* Single mode: original consumer select */}
            {!splitMode && (
              <FormField
                control={form.control}
                name="consumerId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Consumer</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value || ''}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select consumer" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {consumers.map((consumer) => (
                          <SelectItem key={consumer.id} value={consumer.id}>
                            {consumer.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            {/* Split mode: multi-consumer picker */}
            {splitMode && (
              <div className="space-y-2">
                <Label>Select Consumers</Label>
                <Popover open={consumerPickerOpen} onOpenChange={setConsumerPickerOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full justify-between font-normal"
                    >
                      {selectedConsumerIds.length === 0
                        ? 'Select consumers to split with'
                        : `${selectedConsumerIds.length} consumer${selectedConsumerIds.length > 1 ? 's' : ''} selected`}
                      <Users className="h-4 w-4 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-full p-1" align="start">
                    {consumers.map(consumer => {
                      const selected = selectedConsumerIds.includes(consumer.id)
                      return (
                        <div
                          key={consumer.id}
                          onClick={() => toggleConsumer(consumer.id)}
                          className={cn(
                            'flex items-center gap-2 rounded px-3 py-2 cursor-pointer text-sm transition-colors',
                            selected ? 'bg-muted font-medium' : 'hover:bg-muted/50'
                          )}
                        >
                          <div className={cn(
                            'h-4 w-4 rounded border flex items-center justify-center flex-shrink-0',
                            selected ? 'bg-foreground border-foreground' : 'border-muted-foreground'
                          )}>
                            {selected && <Check className="h-3 w-3 text-background" />}
                          </div>
                          {consumer.name}
                        </div>
                      )
                    })}
                  </PopoverContent>
                </Popover>

                {selectedConsumerIds.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {selectedConsumerIds.map(id => {
                      const c = consumers.find(x => x.id === id)
                      return c ? (
                        <Badge
                          key={id}
                          variant="secondary"
                          className="cursor-pointer"
                          onClick={() => toggleConsumer(id)}
                        >
                          {c.name} ✕
                        </Badge>
                      ) : null
                    })}
                  </div>
                )}

                {splitConsumerError && (
                  <p className="text-sm text-red-500">{splitConsumerError}</p>
                )}
              </div>
            )}

            <FormField
              control={form.control}
              name="mealType"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Meal Type</FormLabel>
                  <Select
                    key={mealTypeKey}
                    onValueChange={(value) => {
                      field.onChange(value as 'BREAKFAST' | 'LUNCH' | 'DINNER')
                      form.clearErrors('mealType')
                    }}
                    value={field.value}
                  >
                    <FormControl>
                      <SelectTrigger className={form.formState.errors.mealType ? 'border-red-500' : ''}>
                        <SelectValue placeholder="Select meal type" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {MEAL_TYPES.map((meal) => (
                        <SelectItem key={meal.value} value={meal.value}>
                          {meal.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="amount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{splitMode ? 'Total Amount' : 'Amount'}</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="0.01"
                      placeholder="Enter amount"
                      {...field}
                    />
                  </FormControl>

                  {/* Split preview */}
                  {splitMode && selectedConsumerIds.length > 0 && totalAmount > 0 && (
                    <div className="mt-2 rounded-lg bg-muted px-3 py-2 text-sm">
                      <span className="text-muted-foreground">
                        RS {totalAmount.toFixed(2)} ÷ {selectedConsumerIds.length} people =&nbsp;
                      </span>
                      <span className="font-semibold text-foreground">
                        RS {perPerson.toFixed(2)} per person
                      </span>
                    </div>
                  )}

                  {shortcuts.length > 0 && (
                    <div className="mt-2">
                      <p className="text-sm text-muted-foreground mb-2">Quick shortcuts:</p>
                      <div className="flex flex-wrap gap-2">
                        {shortcuts.map((shortcut) => (
                          <Button
                            key={shortcut.id}
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              form.setValue('amount', shortcut.amount.toString(), { shouldValidate: true })
                            }}
                            className="text-xs"
                          >
                            {shortcut.name} - RS {shortcut.amount.toFixed(2)}
                          </Button>
                        ))}
                      </div>
                    </div>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="date"
              render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel>Date</FormLabel>
                  <Popover>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button
                          variant="outline"
                          className={cn(
                            'w-full pl-3 text-left font-normal',
                            !field.value && 'text-muted-foreground'
                          )}
                        >
                          {field.value ? format(field.value, 'PPP') : <span>Pick a date</span>}
                          <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={field.value}
                        onSelect={field.onChange}
                        disabled={(date) =>
                          date > new Date() || date < new Date('1900-01-01')
                        }
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Button type="submit" disabled={isLoading} className="w-full">
              {isLoading
                ? 'Saving...'
                : isEditing
                  ? 'Update Bill'
                  : splitMode
                    ? `Split Bill (${selectedConsumerIds.length || 0} people)`
                    : 'Add Bill'}
            </Button>
          </form>
        </Form>
      </CardContent>

      {/* Confirmation Dialog */}
      <Dialog open={showConfirmation} onOpenChange={setShowConfirmation}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Confirm Bill Details</DialogTitle>
            <DialogDescription>
              {splitMode
                ? `This will create ${selectedConsumerIds.length} separate bills.`
                : 'Please review the bill details before submitting.'}
            </DialogDescription>
          </DialogHeader>

          {pendingData && (
            <div className="space-y-3">
              {splitMode ? (
                <>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label className="text-sm font-medium text-muted-foreground">Meal Type</Label>
                      <p className="text-sm font-semibold">
                        {MEAL_TYPES.find(m => m.value === pendingData.mealType)?.label}
                      </p>
                    </div>
                    <div>
                      <Label className="text-sm font-medium text-muted-foreground">Date</Label>
                      <p className="text-sm font-semibold">{format(pendingData.date, 'PPP')}</p>
                    </div>
                    <div>
                      <Label className="text-sm font-medium text-muted-foreground">Total Amount</Label>
                      <p className="text-sm font-semibold">RS {totalAmount.toFixed(2)}</p>
                    </div>
                    <div>
                      <Label className="text-sm font-medium text-muted-foreground">Per Person</Label>
                      <p className="text-sm font-semibold text-green-600">RS {perPerson.toFixed(2)}</p>
                    </div>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">Split Between</Label>
                    <div className="mt-1.5 space-y-1">
                      {selectedConsumerIds.map(id => {
                        const c = consumers.find(x => x.id === id)
                        return c ? (
                          <div key={id} className="flex justify-between text-sm rounded bg-muted px-2 py-1">
                            <span>{c.name}</span>
                            <span className="font-medium">RS {perPerson.toFixed(2)}</span>
                          </div>
                        ) : null
                      })}
                    </div>
                  </div>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">Consumer</Label>
                    <p className="text-sm font-semibold">
                      {consumers.find(c => c.id === pendingData.consumerId)?.name || 'Unknown'}
                    </p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">Meal Type</Label>
                    <p className="text-sm font-semibold">
                      {MEAL_TYPES.find(m => m.value === pendingData.mealType)?.label}
                    </p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">Amount</Label>
                    <p className="text-sm font-semibold">RS {parseFloat(pendingData.amount).toFixed(2)}</p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">Date</Label>
                    <p className="text-sm font-semibold">{format(pendingData.date, 'PPP')}</p>
                  </div>
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={handleCancelConfirmation} disabled={isLoading}>
              Cancel
            </Button>
            <Button type="button" onClick={handleConfirmSubmit} disabled={isLoading}>
              {isLoading ? 'Saving...' : splitMode ? `Confirm & Split (${selectedConsumerIds.length})` : 'Confirm & Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  )
}

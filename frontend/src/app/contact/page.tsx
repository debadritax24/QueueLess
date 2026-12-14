'use client';

import React, { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { apiRequest } from '@/lib/api';

const contactSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name'),
  email: z.string().trim().email('Please enter a valid email address'),
  subject: z.string().trim().min(3, 'Please enter a short subject'),
  message: z.string().trim().min(10, 'Message must be at least 10 characters'),
});

type ContactValues = z.infer<typeof contactSchema>;

export default function ContactPage() {
  const [ticketId, setTicketId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ContactValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: { name: '', email: '', subject: '', message: '' },
  });

  const onSubmit = async (values: ContactValues) => {
    setSubmitting(true);
    setTicketId(null);
    try {
      const res = await apiRequest<{ received: boolean; ticket_id: string }>('/contact', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      setTicketId(res.data.ticket_id);
      toast.success('Inquiry submitted — we received your message.');
      reset();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to send message right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6 space-y-6">
      <div className="space-y-2">
        <p className="type-label">Contact</p>
        <h1 className="type-page-heading">Get in touch with QueueLess</h1>
        <p className="type-small">
          Questions about onboarding a clinic, salon, coaching centre, or repair studio in India? Send a note below.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Send a message</CardTitle>
          <CardDescription>
            Send us your scheduling questions or onboarding inquiry.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {ticketId && (
            <div
              role="status"
              className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
            >
              Thank you — your inquiry was received (Reference: <strong>{ticketId}</strong>).
            </div>
          )}
          <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <FormField id="c-name" label="Name" error={errors.name?.message}>
              <Input id="c-name" placeholder="Ananya Sharma" {...register('name')} />
            </FormField>
            <FormField id="c-email" label="Email" error={errors.email?.message}>
              <Input id="c-email" type="email" placeholder="ananya@example.in" {...register('email')} />
            </FormField>
            <FormField id="c-subject" label="Subject" error={errors.subject?.message}>
              <Input id="c-subject" placeholder="Provider onboarding inquiry" {...register('subject')} />
            </FormField>
            <FormField id="c-msg" label="Message" error={errors.message?.message}>
              <Textarea id="c-msg" placeholder="Tell us about your scheduling needs..." {...register('message')} />
            </FormField>
            <Button type="submit" variant="default" disabled={submitting}>
              {submitting ? 'Sending...' : 'Send message'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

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

const contactSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name'),
  email: z.string().email('Please enter a valid email address'),
  message: z.string().trim().min(10, 'Message must be at least 10 characters'),
});

type ContactValues = z.infer<typeof contactSchema>;

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ContactValues>({ resolver: zodResolver(contactSchema) });

  const onSubmit = () => {
    setSubmitted(true);
    toast.success('Inquiry captured locally (demo mode).');
    reset();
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
            Preview contact form with client-side validation.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {submitted && (
            <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
              Thank you — your message was validated and recorded in this session preview.
            </div>
          )}
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <FormField id="c-name" label="Name" error={errors.name?.message}>
              <Input id="c-name" placeholder="Ananya Sharma" {...register('name')} />
            </FormField>
            <FormField id="c-email" label="Email" error={errors.email?.message}>
              <Input id="c-email" type="email" placeholder="ananya@example.in" {...register('email')} />
            </FormField>
            <FormField id="c-msg" label="Message" error={errors.message?.message}>
              <Textarea id="c-msg" placeholder="Tell us about your scheduling needs..." {...register('message')} />
            </FormField>
            <Button type="submit" variant="default">Send message</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

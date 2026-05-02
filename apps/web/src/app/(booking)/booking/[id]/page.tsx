'use client';

import { useEffect, useState, use } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { SpinnerGap, CaretLeft } from '@phosphor-icons/react'
import { api } from '@/lib/api';
import { toast } from '@/hooks/use-toast';
import { calculatePrice, formatVnd } from '@/lib/booking-utils';
import { BookingForm, type BookingFormData, type EventData, type LongTermData } from '@/components/booking-form';
import { BookingSummary } from '@/components/booking-summary';
import { EventFields, LongTermFields } from '@/components/booking-extras';

interface Branch {
  id: string;
  name: string;
  address: string | null;
  images: string[];
  avg_rating: number;
  total_reviews: number;
  opening_hour: string | null;
  closing_hour: string | null;
  default_price: number;
  peak_price: number | null;
  off_peak_price: number | null;
  courts: Array<{
    id: string;
    name: string;
    court_type: string;
    surface_type: string;
    has_lighting: boolean;
    status: string;
  }>;
}

export default function BookingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: branchId } = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();

  const [branch, setBranch] = useState<Branch | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState<BookingFormData | null>(null);
  const [eventData, setEventData] = useState<EventData>({ eventName: '', numParticipants: 1, numCourts: 1, eventDescription: '' });
  const [longTermData, setLongTermData] = useState<LongTermData>({ weekdays: [], durationMonths: 3 });

  const initialCourtId = searchParams.get('courtId') ?? undefined;
  const initialDate = searchParams.get('date') ?? undefined;
  const initialStart = searchParams.get('start') ?? undefined;
  const initialEnd = searchParams.get('end') ?? undefined;

  useEffect(() => {
    api(`/api/v1/branches/${branchId}`)
      .then(async (res) => {
        if (!res.ok) throw new Error();
        const json = await res.json();
        setBranch(json.data);
      })
      .catch(() => {
        toast.error('Không thể tải thông tin cơ sở');
        router.push('/branches');
      })
      .finally(() => setLoading(false));
  }, [branchId, router]);

  async function handleSubmit() {
    if (!formData || !branch) return;

    const { bookingType, courtId, date, startTime, endTime } = formData;
    if (!courtId || !startTime || !endTime) {
      toast.error('Vui lòng chọn sân và giờ');
      return;
    }
    if (bookingType === 'EVENT' && !formData.eventName.trim()) {
      toast.error('Vui lòng nhập tên sự kiện');
      return;
    }
    if (bookingType === 'LONG_TERM' && formData.weekdays.length === 0) {
      toast.error('Vui lòng chọn ít nhất 1 ngày trong tuần');
      return;
    }

    setSubmitting(true);

    const body: Record<string, unknown> = {
      booking_type: bookingType,
      court_id: courtId,
      branch_id: branchId,
      start_time: startTime,
      end_time: endTime,
    };

    if (bookingType === 'HOURLY' || bookingType === 'EVENT') {
      body.date = date;
    }

    if (bookingType === 'EVENT') {
      body.event = {
        event_name: formData.eventName,
        num_participants: formData.numParticipants,
        num_courts: formData.numCourts,
        description: formData.eventDescription || undefined,
      };
    }

    if (bookingType === 'LONG_TERM') {
      body.long_term = {
        weekdays: formData.weekdays,
        duration_months: formData.durationMonths,
        start_date: date,
      };
    }

    try {
      const res = await api('/api/v1/bookings', {
        method: 'POST',
        body: JSON.stringify(body),
      });

      const json = await res.json();

      if (!res.ok) {
        const code = json.error?.code;
        if (code === 'SLOT_TAKEN') {
          toast.error('Khung giờ này vừa được đặt. Vui lòng chọn khung giờ khác');
        } else {
          toast.error(json.error?.message ?? 'Đã xảy ra lỗi');
        }
        setSubmitting(false);
        return;
      }

      router.push(`/booking/${json.data.id}/payment`);
    } catch {
      toast.error('Đã xảy ra lỗi. Vui lòng thử lại');
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <SpinnerGap className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  if (!branch) return null;

  const mobileTotal = formData?.startTime && formData?.endTime
    ? formatVnd(calculatePrice({
        bookingType: formData.bookingType,
        startTime: formData.startTime,
        endTime: formData.endTime,
        defaultPrice: branch.default_price,
        peakPrice: branch.peak_price,
        offPeakPrice: branch.off_peak_price,
        numCourts: formData.numCourts,
        weekdays: formData.weekdays,
        durationMonths: formData.durationMonths,
      }).total)
    : '—';

  return (
    <div className="flex flex-col gap-6">
      <a
        href={`/branches/${branchId}`}
        className="flex items-center gap-1.5 text-sm text-grey-500 hover:text-primary transition-colors w-fit"
      >
        <CaretLeft size={16} />
        Quay lại {branch.name}
      </a>

      <h1 className="text-2xl font-bold text-grey-900">Đặt sân</h1>

      <div className="flex flex-col lg:flex-row gap-8">
        <div className="flex-1 min-w-0">
          <div className="bg-white rounded-2xl border border-grey-100 p-5">
            <BookingForm
              branchId={branchId}
              branch={branch}
              initialCourtId={initialCourtId}
              initialDate={initialDate}
              initialStart={initialStart}
              initialEnd={initialEnd}
              courts={branch.courts}
              eventData={eventData}
              longTermData={longTermData}
              onChange={setFormData}
            />
          </div>
        </div>

        <div className="hidden lg:block w-80 shrink-0">
          <div className="sticky top-24 flex flex-col gap-4">
            {/* Event/Long-term extras in sidebar */}
            {formData?.bookingType === 'EVENT' && (
              <EventFields
                {...eventData}
                onEventName={(v) => setEventData((d) => ({ ...d, eventName: v }))}
                onNumParticipants={(v) => setEventData((d) => ({ ...d, numParticipants: v }))}
                onNumCourts={(v) => setEventData((d) => ({ ...d, numCourts: v }))}
                onEventDescription={(v) => setEventData((d) => ({ ...d, eventDescription: v }))}
              />
            )}
            {formData?.bookingType === 'LONG_TERM' && (
              <LongTermFields
                {...longTermData}
                onWeekdays={(v) => setLongTermData((d) => ({ ...d, weekdays: v }))}
                onDurationMonths={(v) => setLongTermData((d) => ({ ...d, durationMonths: v }))}
              />
            )}
            {formData && (
              <BookingSummary
                branchName={branch.name}
                courtName={formData.courtName}
                bookingType={formData.bookingType}
                date={formData.date}
                startTime={formData.startTime}
                endTime={formData.endTime}
                defaultPrice={branch.default_price}
                peakPrice={branch.peak_price}
                offPeakPrice={branch.off_peak_price}
                numCourts={formData.numCourts}
                weekdays={formData.weekdays}
                durationMonths={formData.durationMonths}
                showSubmit
                submitLabel="Đặt sân"
                onSubmit={handleSubmit}
                submitting={submitting}
              />
            )}
          </div>
        </div>
      </div>

      {/* Mobile: extras + submit */}
      {formData?.bookingType === 'EVENT' && (
        <div className="lg:hidden">
          <EventFields
            {...eventData}
            onEventName={(v) => setEventData((d) => ({ ...d, eventName: v }))}
            onNumParticipants={(v) => setEventData((d) => ({ ...d, numParticipants: v }))}
            onNumCourts={(v) => setEventData((d) => ({ ...d, numCourts: v }))}
            onEventDescription={(v) => setEventData((d) => ({ ...d, eventDescription: v }))}
          />
        </div>
      )}
      {formData?.bookingType === 'LONG_TERM' && (
        <div className="lg:hidden">
          <LongTermFields
            {...longTermData}
            onWeekdays={(v) => setLongTermData((d) => ({ ...d, weekdays: v }))}
            onDurationMonths={(v) => setLongTermData((d) => ({ ...d, durationMonths: v }))}
          />
        </div>
      )}
      {formData && (
        <div className="lg:hidden bg-white rounded-2xl border border-grey-100 p-5 flex flex-col gap-4">
          {formData.startTime && formData.endTime && (
            <div className="flex items-center justify-between">
              <span className="text-sm text-grey-500">Tổng cộng</span>
              <span className="text-xl font-bold text-grey-900">{mobileTotal}</span>
            </div>
          )}
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!formData.startTime || !formData.endTime || submitting}
            className="h-14 rounded-2xl bg-primary text-white font-bold text-base flex items-center justify-center gap-2 hover:bg-primary-pressed transition-all active:scale-[0.97] disabled:bg-grey-100 disabled:text-grey-300 w-full"
          >
            {submitting ? (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              'Đặt sân ngay'
            )}
          </button>
        </div>
      )}
    </div>
  );
}

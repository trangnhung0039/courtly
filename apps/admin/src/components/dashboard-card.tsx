'use client';

import type React from 'react';

interface DashboardCardProps {
  icon: React.ElementType;
  count: number;
  label: string;
  onClick?: () => void;
}

export function DashboardCard({ icon: Icon, count, label, onClick }: DashboardCardProps) {
  return (
    <div
      onClick={onClick}
      className={`bg-white rounded-2xl p-6 shadow-md border border-[#D6E6F2] transition-shadow ${
        onClick ? 'cursor-pointer hover:shadow-lg' : ''
      }`}
    >
      <div className="flex items-center gap-4">
        <div className="w-12 h-12 rounded-full flex items-center justify-center bg-[#BDE8F5]/30">
          <Icon size={24} className="text-[#4988C4]" />
        </div>
        <div>
          <p className="text-3xl font-bold text-[#0F2854]">{count}</p>
          <p className="text-sm text-[#4A6A8A] mt-0.5">{label}</p>
        </div>
      </div>
    </div>
  );
}

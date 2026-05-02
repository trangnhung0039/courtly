export default function MainLoading() {
  return (
    <div className="space-y-6 w-full max-w-none">
      <div className="flex items-center gap-4">
        <div
          className="size-9 rounded-full border-2 border-[#D6E6F2] border-t-[#4988C4] animate-spin shrink-0"
          aria-hidden
        />
        <div className="space-y-2 flex-1">
          <div className="h-7 bg-[#EAF3FA] rounded-xl w-52 animate-pulse" />
          <p className="text-sm text-[#7393B0]">Đang tải trang...</p>
        </div>
      </div>
      <div className="h-40 bg-[#EAF3FA] rounded-2xl animate-pulse" />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="h-24 bg-[#EAF3FA] rounded-2xl animate-pulse" />
        <div className="h-24 bg-[#EAF3FA] rounded-2xl animate-pulse" />
        <div className="h-24 bg-[#EAF3FA] rounded-2xl animate-pulse" />
      </div>
    </div>
  );
}

import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import dotenv from 'dotenv';

dotenv.config({ override: true });

const db = new PrismaClient();

function timeVal(hhmm) {
  return new Date(`1970-01-01T${hhmm}:00.000Z`);
}

async function main() {
  const passwordHash = await bcrypt.hash('Test1234!', 12);

  // ─── Admin ───────────────────────────────────────────
  const admin = await db.user.upsert({
    where: { email: 'admin@courtly.vn' },
    update: {
      emailVerified: true,
      status: 'ACTIVE',
    },
    create: {
      email: 'admin@courtly.vn',
      passwordHash,
      fullName: 'Admin Courtly',
      role: 'ADMIN',
      status: 'ACTIVE',
      emailVerified: true,
    },
  });
  console.log(`Admin: ${admin.email}`);

  // ─── Owner ───────────────────────────────────────────
  const owner = await db.user.upsert({
    where: { email: 'owner@courtly.vn' },
    update: {
      emailVerified: true,
      status: 'ACTIVE',
    },
    create: {
      email: 'owner@courtly.vn',
      passwordHash,
      fullName: 'Nguyễn Văn Chủ Sân',
      phone: '0901234567',
      role: 'OWNER',
      status: 'ACTIVE',
      emailVerified: true,
    },
  });
  console.log(`Owner: ${owner.email}`);

  // ─── Customer ────────────────────────────────────────
  const customer = await db.user.upsert({
    where: { email: 'customer@courtly.vn' },
    update: {
      emailVerified: true,
      status: 'ACTIVE',
    },
    create: {
      email: 'customer@courtly.vn',
      passwordHash,
      fullName: 'Trần Thị Khách Hàng',
      phone: '0912345678',
      role: 'CUSTOMER',
      status: 'ACTIVE',
      emailVerified: true,
    },
  });
  console.log(`Customer: ${customer.email}`);

  // ─── Customer tier (for loyalty points) ──────────────
  await db.customerTierRecord.upsert({
    where: { userId: customer.id },
    update: {},
    create: {
      userId: customer.id,
      tier: 'SILVER',
      totalPoints: 350,
      activePoints: 200,
      reputationScore: 85,
      onTimeRate: 95,
      cancellationRate: 2,
      totalCompleted: 12,
      totalReviews: 5,
      badges: ['early_bird', 'loyal_player'],
    },
  });

  await db.ownerVerification.upsert({
    where: { ownerId: owner.id },
    update: {
      ownerName: 'Nguyễn Văn Chủ Sân',
      phone: '0901234567',
      email: 'owner@courtly.vn',
      idType: 'CCCD',
      idCardNumber: '079123456789',
      idCardIssuedDate: new Date('2022-05-20'),
      idCardIssuedPlace: 'Cục CSQLHC về TTXH',
      idCardFrontUrl: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=800',
      idCardBackUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=800',
      courtPhotoOverview: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?w=1200',
      courtPhotoSignage: 'https://images.unsplash.com/photo-1554068865-24cecd4e34b8?w=1200',
      courtPhotoPlaying: 'https://images.unsplash.com/photo-1587280501635-68a0e82cd5ff?w=1200',
      courtPhotoExterior: 'https://images.unsplash.com/photo-1519311965067-36d3e5f33d39?w=1200',
      branchName: 'Courtly Elite Arena',
      address: '123 Điện Biên Phủ, Phường 15',
      district: 'Bình Thạnh',
      city: 'Hồ Chí Minh',
      googleMapsLink: 'https://maps.google.com/?q=10.8012,106.7109',
      agreedTerms: true,
      agreedAccuracy: true,
      status: 'APPROVED',
      adminNote: 'Seed demo: hồ sơ đã duyệt',
      reviewedBy: admin.id,
      reviewedAt: new Date('2026-03-20T09:00:00.000Z'),
    },
    create: {
      ownerId: owner.id,
      ownerName: 'Nguyễn Văn Chủ Sân',
      phone: '0901234567',
      email: 'owner@courtly.vn',
      idType: 'CCCD',
      idCardNumber: '079123456789',
      idCardIssuedDate: new Date('2022-05-20'),
      idCardIssuedPlace: 'Cục CSQLHC về TTXH',
      idCardFrontUrl: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=800',
      idCardBackUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=800',
      courtPhotoOverview: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?w=1200',
      courtPhotoSignage: 'https://images.unsplash.com/photo-1554068865-24cecd4e34b8?w=1200',
      courtPhotoPlaying: 'https://images.unsplash.com/photo-1587280501635-68a0e82cd5ff?w=1200',
      courtPhotoExterior: 'https://images.unsplash.com/photo-1519311965067-36d3e5f33d39?w=1200',
      branchName: 'Courtly Elite Arena',
      address: '123 Điện Biên Phủ, Phường 15',
      district: 'Bình Thạnh',
      city: 'Hồ Chí Minh',
      googleMapsLink: 'https://maps.google.com/?q=10.8012,106.7109',
      agreedTerms: true,
      agreedAccuracy: true,
      status: 'APPROVED',
      adminNote: 'Seed demo: hồ sơ đã duyệt',
      reviewedBy: admin.id,
      reviewedAt: new Date('2026-03-20T09:00:00.000Z'),
    },
  });
  console.log('Owner verification demo: approved');

  // ─── Branch 1: Bình Thạnh ───────────────────────────
  const branch1 = await db.branch.upsert({
    where: { id: '00000000-0000-0000-0000-000000000001' },
    update: {},
    create: {
      id: '00000000-0000-0000-0000-000000000001',
      ownerId: owner.id,
      name: 'Sân Cầu Lông Bình Thạnh',
      brandName: 'Courtly Sports',
      address: '123 Điện Biên Phủ, Phường 15',
      city: 'Hồ Chí Minh',
      district: 'Bình Thạnh',
      lat: 10.8012,
      lng: 106.7109,
      description: 'Hệ thống sân cầu lông hiện đại nhất khu vực Bình Thạnh, trang bị đầy đủ tiện nghi cao cấp. Mặt sân PVC nhập khẩu từ Thái Lan, hệ thống đèn LED chiếu sáng tiêu chuẩn thi đấu quốc tế BWF. Không gian thoáng mát với hệ thống quạt công nghiệp, trần cao 9m. Phù hợp cho mọi trình độ từ phong trào đến chuyên nghiệp. Bãi đỗ xe rộng rãi, miễn phí cho khách đặt sân.',
      amenities: ['parking', 'changing_room', 'shower', 'lighting', 'wifi', 'water_dispenser', 'canteen', 'pro_shop'],
      images: [
        'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?w=800',
        'https://images.unsplash.com/photo-1613918431703-aa50889e3be4?w=800',
        'https://images.unsplash.com/photo-1554068865-24cecd4e34b8?w=800',
        'https://images.unsplash.com/photo-1587280501635-68a0e82cd5ff?w=800',
        'https://images.unsplash.com/photo-1558618666-fcd25c85f82e?w=800',
        'https://images.unsplash.com/photo-1519311965067-36d3e5f33d39?w=800',
      ],
      openingHour: timeVal('06:00'),
      closingHour: timeVal('22:00'),
      operatingDays: [1, 2, 3, 4, 5, 6, 7],
      defaultPrice: 150000,
      peakPrice: 200000,
      offPeakPrice: 100000,
      avgRating: 4.5,
      totalReviews: 42,
      totalCourts: 4,
      status: 'ACTIVE',
      contactName: 'Nguyễn Văn Chủ Sân',
      contactPhone: '0901234567',
      contactEmail: 'owner@courtly.vn',
    },
  });
  console.log(`Branch 1: ${branch1.name}`);

  // Courts for Branch 1
  const courtNames1 = ['Sân 1', 'Sân 2', 'Sân 3', 'Sân 4'];
  const courts1 = [];
  for (let i = 0; i < courtNames1.length; i++) {
    const court = await db.court.upsert({
      where: { id: `00000000-0000-0000-0001-00000000000${i + 1}` },
      update: {
        status: i === 3 ? 'LOCKED' : 'ACTIVE',
        lockReason: i === 3 ? 'Seed demo: tạm ngừng để bảo trì mặt sân' : null,
      },
      create: {
        id: `00000000-0000-0000-0001-00000000000${i + 1}`,
        branchId: branch1.id,
        name: courtNames1[i],
        courtType: i < 2 ? 'Đôi' : 'Đơn',
        surfaceType: i < 3 ? 'PVC' : 'Gỗ',
        hasLighting: true,
        status: i === 3 ? 'LOCKED' : 'ACTIVE',
        lockReason: i === 3 ? 'Seed demo: tạm ngừng để bảo trì mặt sân' : null,
      },
    });
    courts1.push(court);
  }
  console.log(`  → ${courts1.length} courts created`);

  // ─── Branch 2: Quận 7 ───────────────────────────────
  const branch2 = await db.branch.upsert({
    where: { id: '00000000-0000-0000-0000-000000000002' },
    update: {},
    create: {
      id: '00000000-0000-0000-0000-000000000002',
      ownerId: owner.id,
      name: 'Sân Cầu Lông Phú Mỹ Hưng',
      address: '456 Nguyễn Đức Cảnh, Tân Phong',
      city: 'Hồ Chí Minh',
      district: 'Quận 7',
      lat: 10.7295,
      lng: 106.7017,
      description: 'Sân cầu lông đẳng cấp 5 sao tại trung tâm Phú Mỹ Hưng. Không gian sang trọng rộng 1.200m², máy lạnh trung tâm toàn bộ khu vực thi đấu. Mặt sân PVC Gerflor (Pháp) — cùng loại sử dụng tại Olympic. Trần cao 12m không vướng, hệ thống đèn LED 500 lux. Phòng thay đồ VIP với tủ locker cá nhân, khu vực giải khát và pro shop bán vợt/giày/phụ kiện. Bãi đỗ xe hầm B1 miễn phí, an ninh 24/7.',
      amenities: ['parking', 'changing_room', 'shower', 'lighting', 'air_conditioning', 'canteen', 'locker', 'pro_shop', 'wifi'],
      images: [
        'https://images.unsplash.com/photo-1554068865-24cecd4e34b8?w=800',
        'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?w=800',
        'https://images.unsplash.com/photo-1558618666-fcd25c85f82e?w=800',
        'https://images.unsplash.com/photo-1519311965067-36d3e5f33d39?w=800',
        'https://images.unsplash.com/photo-1587280501635-68a0e82cd5ff?w=800',
      ],
      openingHour: timeVal('07:00'),
      closingHour: timeVal('23:00'),
      operatingDays: [1, 2, 3, 4, 5, 6, 7],
      defaultPrice: 180000,
      peakPrice: 250000,
      offPeakPrice: 120000,
      avgRating: 4.8,
      totalReviews: 28,
      totalCourts: 3,
      status: 'ACTIVE',
      contactName: 'Nguyễn Văn Chủ Sân',
      contactPhone: '0901234567',
      contactEmail: 'owner@courtly.vn',
    },
  });
  console.log(`Branch 2: ${branch2.name}`);

  // Courts for Branch 2
  const courtNames2 = ['Sân A', 'Sân B', 'Sân C'];
  for (let i = 0; i < courtNames2.length; i++) {
    await db.court.upsert({
      where: { id: `00000000-0000-0000-0002-00000000000${i + 1}` },
      update: {},
      create: {
        id: `00000000-0000-0000-0002-00000000000${i + 1}`,
        branchId: branch2.id,
        name: courtNames2[i],
        courtType: 'Đôi',
        surfaceType: 'PVC',
        hasLighting: true,
        status: i < 2 ? 'ACTIVE' : 'ACTIVE',
      },
    });
  }
  console.log(`  → ${courtNames2.length} courts created`);

  // ─── Branches Hà Nội (demo bản đồ / tìm kiếm) ─────────
  const hanoiBranches = [
    {
      id: '00000000-0000-0000-0000-000000000003',
      courtPrefix: '0003',
      name: 'Sân Cầu Lông Hoàn Kiếm',
      address: '12 Hàng Bông, Phường Hàng Gai',
      district: 'Hoàn Kiếm',
      lat: 21.0265,
      lng: 105.8482,
      defaultPrice: 140000,
      peakPrice: 190000,
      offPeakPrice: 95000,
      avgRating: 4.4,
      totalReviews: 18,
      totalCourts: 3,
      desc: 'Sân phong trào ngay trung tâm, thuận tiện đi làm xong ghé đánh. Mặt sân PVC, đèn LED.',
    },
    {
      id: '00000000-0000-0000-0000-000000000004',
      courtPrefix: '0004',
      name: 'Sân Cầu Lông Cầu Giấy Arena',
      address: '88 Trần Thái Tông, Phường Dịch Vọng',
      district: 'Cầu Giấy',
      lat: 21.0328,
      lng: 105.7996,
      defaultPrice: 160000,
      peakPrice: 220000,
      offPeakPrice: 110000,
      avgRating: 4.6,
      totalReviews: 31,
      totalCourts: 4,
      desc: 'Không gian rộng, bãi xe máy có mái. Phù hợp hội nhóm công ty khu Cầu Giấy.',
    },
    {
      id: '00000000-0000-0000-0000-000000000005',
      courtPrefix: '0005',
      name: 'Sân Cầu Lông Đống Đa Sport',
      address: '45 Khâm Thiên, Phường Khâm Thiên',
      district: 'Đống Đa',
      lat: 21.0189,
      lng: 105.8341,
      defaultPrice: 130000,
      peakPrice: 170000,
      offPeakPrice: 90000,
      avgRating: 4.2,
      totalReviews: 12,
      totalCourts: 2,
      desc: 'Giá mềm, sân đôi và đơn. Có phòng thay đồ, nước uống tại chỗ.',
    },
    {
      id: '00000000-0000-0000-0000-000000000006',
      courtPrefix: '0006',
      name: 'Sân Cầu Lông Minh Khai',
      address: '120 Minh Khai, Phường Minh Khai',
      district: 'Hai Bà Trưng',
      lat: 21.0054,
      lng: 105.8628,
      defaultPrice: 155000,
      peakPrice: 210000,
      offPeakPrice: 105000,
      avgRating: 4.5,
      totalReviews: 24,
      totalCourts: 3,
      desc: 'Khu vực Hai Bà Trưng — sân mới resurfacing, hệ thống đèn ổn định buổi tối.',
    },
    {
      id: '00000000-0000-0000-0000-000000000007',
      courtPrefix: '0007',
      name: 'Sân Cầu Lông Mỹ Đình Court',
      address: '16 Phạm Hùng, Phường Mỹ Đình 2',
      district: 'Nam Từ Liêm',
      lat: 21.0072,
      lng: 105.7835,
      defaultPrice: 170000,
      peakPrice: 230000,
      offPeakPrice: 115000,
      avgRating: 4.7,
      totalReviews: 36,
      totalCourts: 5,
      desc: 'Gần bến xe Mỹ Đình, nhiều sân — phù hợp giải nội bộ và đặt theo khung giờ cố định.',
    },
    {
      id: '00000000-0000-0000-0000-000000000008',
      courtPrefix: '0008',
      name: 'Sân Cầu Lông Long Biên Riverside',
      address: '203 Nguyễn Văn Cừ, Phường Ngọc Lâm',
      district: 'Long Biên',
      lat: 21.0448,
      lng: 105.8942,
      defaultPrice: 145000,
      peakPrice: 195000,
      offPeakPrice: 98000,
      avgRating: 4.3,
      totalReviews: 15,
      totalCourts: 3,
      desc: 'View sông Hồng, gió mát. Sân đôi chủ đạo, có chỗ để xe ô tô.',
    },
  ];

  const hnImages = [
    'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?w=800',
    'https://images.unsplash.com/photo-1613918431703-aa50889e3be4?w=800',
    'https://images.unsplash.com/photo-1554068865-24cecd4e34b8?w=800',
    'https://images.unsplash.com/photo-1587280501635-68a0e82cd5ff?w=800',
  ];

  for (let b = 0; b < hanoiBranches.length; b++) {
    const hb = hanoiBranches[b];
    const branch = await db.branch.upsert({
      where: { id: hb.id },
      update: {
        lat: hb.lat,
        lng: hb.lng,
        city: 'Hà Nội',
        district: hb.district,
        status: 'ACTIVE',
      },
      create: {
        id: hb.id,
        ownerId: owner.id,
        name: hb.name,
        brandName: 'Courtly Hà Nội',
        address: hb.address,
        city: 'Hà Nội',
        district: hb.district,
        lat: hb.lat,
        lng: hb.lng,
        description: hb.desc,
        amenities: ['parking', 'changing_room', 'lighting', 'water_dispenser'],
        images: [...hnImages],
        openingHour: timeVal('06:00'),
        closingHour: timeVal('22:00'),
        operatingDays: [1, 2, 3, 4, 5, 6, 7],
        defaultPrice: hb.defaultPrice,
        peakPrice: hb.peakPrice,
        offPeakPrice: hb.offPeakPrice,
        avgRating: hb.avgRating,
        totalReviews: hb.totalReviews,
        totalCourts: hb.totalCourts,
        status: 'ACTIVE',
        contactName: 'Nguyễn Văn Chủ Sân',
        contactPhone: '0901234567',
        contactEmail: 'owner@courtly.vn',
      },
    });
    console.log(`Branch HN: ${branch.name}`);

    for (let c = 0; c < hb.totalCourts; c++) {
      const courtId = `00000000-0000-0000-${hb.courtPrefix}-00000000000${c + 1}`;
      await db.court.upsert({
        where: { id: courtId },
        update: {},
        create: {
          id: courtId,
          branchId: branch.id,
          name: `Sân ${c + 1}`,
          courtType: c % 2 === 0 ? 'Đôi' : 'Đơn',
          surfaceType: 'PVC',
          hasLighting: true,
          status: 'ACTIVE',
        },
      });
    }
    console.log(`  → ${hb.totalCourts} courts (Hà Nội)`);
  }

  // ─── Vouchers ────────────────────────────────────────
  await db.voucher.upsert({
    where: { code: 'WELCOME10' },
    update: {},
    create: {
      code: 'WELCOME10',
      name: 'Ưu đãi chào mừng',
      type: 'PERCENT',
      value: 10,
      maxDiscount: 30000,
      minOrderAmount: 100000,
      maxUses: 1000,
      usesPerUser: 1,
      currentUses: 0,
      status: 'ACTIVE',
      startDate: new Date('2026-01-01'),
      endDate: new Date('2026-12-31'),
      createdBy: admin.id,
    },
  });

  await db.voucher.upsert({
    where: { code: 'GIAM20K' },
    update: {},
    create: {
      code: 'GIAM20K',
      name: 'Giảm 20.000đ',
      type: 'FIXED',
      value: 20000,
      minOrderAmount: 150000,
      maxUses: 500,
      usesPerUser: 2,
      currentUses: 0,
      status: 'ACTIVE',
      startDate: new Date('2026-01-01'),
      endDate: new Date('2026-12-31'),
      createdBy: admin.id,
    },
  });

  const ownerVoucherSeeds = [
    {
      code: 'ELITE20',
      name: 'Elite giảm 20%',
      type: 'PERCENT',
      value: 20,
      minOrderAmount: 180000,
      maxUses: 200,
      usesPerUser: 1,
      currentUses: 24,
      status: 'ACTIVE',
      autoApply: true,
      branchId: branch1.id,
      targetTiers: ['GOLD', 'PLATINUM'],
    },
    {
      code: 'PREMIUM50K',
      name: 'Premium giảm 50K',
      type: 'FIXED',
      value: 50000,
      minOrderAmount: 250000,
      maxUses: 120,
      usesPerUser: 1,
      currentUses: 11,
      status: 'ACTIVE',
      autoApply: false,
      branchId: branch2.id,
      targetTiers: ['SILVER', 'GOLD', 'PLATINUM'],
    },
    {
      code: 'VIPWEEKDAY',
      name: 'Ưu đãi ngày thường VIP',
      type: 'PERCENT',
      value: 15,
      minOrderAmount: 120000,
      maxUses: 300,
      usesPerUser: 2,
      currentUses: 57,
      status: 'PAUSED',
      autoApply: false,
      branchId: branch1.id,
      targetTiers: ['PLATINUM'],
    },
  ];

  for (const voucherSeed of ownerVoucherSeeds) {
    await db.voucher.upsert({
      where: { code: voucherSeed.code },
      update: voucherSeed,
      create: {
        ...voucherSeed,
        maxDiscount: voucherSeed.type === 'PERCENT' ? 80000 : null,
        combinable: false,
        description: 'Voucher demo cho owner premium/elite',
        startDate: new Date('2026-01-01'),
        endDate: new Date('2026-12-31'),
        createdBy: owner.id,
      },
    });
  }
  console.log('Vouchers: WELCOME10, GIAM20K, ELITE20, PREMIUM50K, VIPWEEKDAY');

  // ─── Completed bookings + Reviews ────────────────────
  const reviewData = [
    { court: 0, branch: branch1, days: -30, rating: 5, comment: 'Sân rất đẹp, mặt sân PVC êm chân. Đèn sáng, không gian thoáng mát. Sẽ quay lại!' },
    { court: 1, branch: branch1, days: -25, rating: 4, comment: 'Sân tốt, giá hợp lý. Bãi đỗ xe rộng. Chỉ tiếc là cuối tuần hơi đông, khó đặt giờ đẹp.' },
    { court: 2, branch: branch1, days: -20, rating: 5, comment: 'Mình chơi ở đây 3 tháng rồi, rất hài lòng. Nhân viên thân thiện, sân sạch sẽ.' },
    { court: 0, branch: branch1, days: -15, rating: 4, comment: 'Giá giờ cao điểm hơi đắt nhưng chất lượng xứng đáng. WiFi mạnh, có quán nước ngay sân.' },
    { court: 3, branch: branch1, days: -10, rating: 5, comment: 'Sân gỗ chất lượng cao, đánh rất sướng. Recommend cho ai thích sân gỗ!' },
    { court: 0, branch: branch2, days: -28, rating: 5, comment: 'Đẳng cấp 5 sao thật sự! Máy lạnh mát, sân Gerflor xịn. Locker room sạch đẹp.' },
    { court: 1, branch: branch2, days: -22, rating: 5, comment: 'Sân đẹp nhất Quận 7. Mặt sân Olympic, đèn sáng đều. Pro shop có đủ đồ.' },
    { court: 2, branch: branch2, days: -14, rating: 4, comment: 'Không gian rất sang, phù hợp đưa đối tác đi giao lưu. Canteen đồ uống ngon.' },
  ];

  for (let i = 0; i < reviewData.length; i++) {
    const r = reviewData[i];
    const bookDate = new Date();
    bookDate.setDate(bookDate.getDate() + r.days);
    const bookingId = `00000000-0000-0000-1000-00000000000${i + 1}`;
    const courtIdx = r.court;
    const courtId = r.branch.id === branch1.id
      ? `00000000-0000-0000-0001-00000000000${courtIdx + 1}`
      : `00000000-0000-0000-0002-00000000000${courtIdx + 1}`;

    await db.booking.upsert({
      where: { id: bookingId },
      update: {},
      create: {
        id: bookingId,
        customerId: customer.id,
        courtId,
        branchId: r.branch.id,
        bookingType: 'HOURLY',
        date: bookDate,
        startTime: timeVal('18:00'),
        endTime: timeVal('19:00'),
        totalAmount: r.branch.id === branch1.id ? 200000 : 250000,
        serviceFee: 0,
        finalAmount: r.branch.id === branch1.id ? 200000 : 250000,
        status: 'COMPLETED',
        completedAt: bookDate,
      },
    });

    await db.review.upsert({
      where: { bookingId },
      update: {
        rating: r.rating,
        comment: r.comment,
        isHidden: i === 1,
        hiddenBy: i === 1 ? admin.id : null,
      },
      create: {
        bookingId,
        customerId: customer.id,
        branchId: r.branch.id,
        rating: r.rating,
        comment: r.comment,
        isHidden: i === 1,
        hiddenBy: i === 1 ? admin.id : null,
      },
    });
  }
  console.log(`Reviews: ${reviewData.length} created`);

  // ─── Booking hoàn thành chưa đánh giá (test flow review) ─
  const pendingReviewBookingId = '00000000-0000-0000-1000-000000000099';
  const pendingReviewDate = new Date();
  pendingReviewDate.setDate(pendingReviewDate.getDate() - 3);
  await db.booking.upsert({
    where: { id: pendingReviewBookingId },
    update: {},
    create: {
      id: pendingReviewBookingId,
      customerId: customer.id,
      courtId: '00000000-0000-0000-0001-000000000001',
      branchId: branch1.id,
      bookingType: 'HOURLY',
      date: pendingReviewDate,
      startTime: timeVal('14:00'),
      endTime: timeVal('15:00'),
      totalAmount: 150000,
      serviceFee: 0,
      finalAmount: 150000,
      status: 'COMPLETED',
      completedAt: pendingReviewDate,
    },
  });
  console.log(`Pending review booking: ${pendingReviewBookingId} (customer@courtly.vn, tab Hoàn thành → Đánh giá)`);

  // ─── Event Booking Demo ────────────────────────────
  const eventBookingId = '00000000-0000-0000-1000-000000000201';
  const eventDate = new Date();
  eventDate.setDate(eventDate.getDate() + 7); // Next week
  await db.booking.upsert({
    where: { id: eventBookingId },
    update: {},
    create: {
      id: eventBookingId,
      customerId: customer.id,
      courtId: courts1[0].id,
      branchId: branch1.id,
      bookingType: 'EVENT',
      date: eventDate,
      startTime: timeVal('08:00'),
      endTime: timeVal('12:00'),
      totalAmount: 1000000,
      serviceFee: 50000,
      finalAmount: 1050000,
      status: 'CONFIRMED',
    },
  });

  await db.eventBooking.upsert({
    where: { bookingId: eventBookingId },
    update: {},
    create: {
      bookingId: eventBookingId,
      eventName: 'Giải Cầu Lông Giao Lưu Nội Bộ',
      numParticipants: 20,
      numCourts: 2,
      description: 'Giải đấu nhỏ cho các thành viên trong công ty giao lưu.',
    },
  });
  console.log('Event booking demo: created');

  // ─── Long-term Booking Demo ────────────────────────
  const longTermBookingId = '00000000-0000-0000-1000-000000000301';
  const startDate = new Date();
  startDate.setDate(startDate.getDate() + 1);
  const endDate = new Date();
  endDate.setMonth(endDate.getMonth() + 1);

  await db.booking.upsert({
    where: { id: longTermBookingId },
    update: {},
    create: {
      id: longTermBookingId,
      customerId: customer.id,
      courtId: courts1[1].id,
      branchId: branch1.id,
      bookingType: 'LONG_TERM',
      startTime: timeVal('19:00'),
      endTime: timeVal('21:00'),
      totalAmount: 3200000,
      discountAmount: 320000,
      finalAmount: 2880000,
      status: 'CONFIRMED',
    },
  });

  await db.longTermBooking.upsert({
    where: { bookingId: longTermBookingId },
    update: {},
    create: {
      bookingId: longTermBookingId,
      weekdays: [1, 3, 5], // T2, T4, T6
      durationMonths: 1,
      discountPercent: 10,
      startDate: startDate,
      endDate: endDate,
    },
  });

  // Generate sessions for 1 week as demo
  for (let i = 0; i < 3; i++) {
    const sessionDate = new Date(startDate);
    sessionDate.setDate(sessionDate.getDate() + (i * 2));
    await db.bookingSession.upsert({
      where: {
        courtId_date_startTime: {
          courtId: courts1[1].id,
          date: sessionDate,
          startTime: timeVal('19:00'),
        },
      },
      update: {},
      create: {
        bookingId: longTermBookingId,
        courtId: courts1[1].id,
        date: sessionDate,
        startTime: timeVal('19:00'),
        endTime: timeVal('21:00'),
        status: 'CONFIRMED',
      },
    });
  }
  console.log('Long-term booking demo: created with sessions');

  // ─── Owner tier (for service fee calculation) ────────
  await db.ownerTierRecord.upsert({
    where: { userId: owner.id },
    update: {
      tier: 'ELITE',
      subscriptionPlan: 'ELITE',
      subscriptionFee: 1999000,
      feePercent: 1.5,
      monthlyBookings: 780,
      avgRating: 4.8,
      fillRate: 88,
      cancellationRate: 1,
      responseRate: 99,
      isGraceMonth: false,
    },
    create: {
      userId: owner.id,
      tier: 'ELITE',
      subscriptionPlan: 'ELITE',
      subscriptionFee: 1999000,
      feePercent: 1.5,
      monthlyBookings: 780,
      avgRating: 4.8,
      fillRate: 88,
      cancellationRate: 1,
      responseRate: 99,
      isGraceMonth: false,
    },
  });

  await db.branchBranding.upsert({
    where: { branchId: branch1.id },
    update: {
      displayName: 'Courtly Elite Arena',
      tagline: 'Sân cầu lông cao cấp cho người chơi nghiêm túc',
      brandColor: '#1C4D8D',
      logoUrl: 'https://images.unsplash.com/photo-1519311965067-36d3e5f33d39?w=400',
      bannerUrl: 'https://images.unsplash.com/photo-1554068865-24cecd4e34b8?w=1200',
      announcement: 'Giảm 20% khung giờ thấp điểm cho hội viên VIP tuần này.',
      showRating: true,
      showBookingCount: true,
      website: 'https://courtly.vn',
      facebook: 'courtlysports',
      instagram: '@courtlyelitearena',
      phone: '0901234567',
    },
    create: {
      branchId: branch1.id,
      displayName: 'Courtly Elite Arena',
      tagline: 'Sân cầu lông cao cấp cho người chơi nghiêm túc',
      brandColor: '#1C4D8D',
      logoUrl: 'https://images.unsplash.com/photo-1519311965067-36d3e5f33d39?w=400',
      bannerUrl: 'https://images.unsplash.com/photo-1554068865-24cecd4e34b8?w=1200',
      announcement: 'Giảm 20% khung giờ thấp điểm cho hội viên VIP tuần này.',
      showRating: true,
      showBookingCount: true,
      website: 'https://courtly.vn',
      facebook: 'courtlysports',
      instagram: '@courtlyelitearena',
      phone: '0901234567',
    },
  });

  await db.ownerWalletTransaction.deleteMany({
    where: {
      ownerId: owner.id,
      OR: [
        { note: { startsWith: 'Seed wallet demo' } },
        { note: { startsWith: 'Seed withdrawal demo' } },
      ],
    },
  });

  await db.ownerWalletTransaction.create({
    data: {
      ownerId: owner.id,
      type: 'BOOKING_EARNING',
      amount: 25000000,
      note: 'Seed wallet demo - available balance',
    },
  });

  const verifiedBankAccount = await db.bankAccount.upsert({
    where: { id: '00000000-0000-0000-3000-000000000001' },
    update: {
      ownerId: owner.id,
      bankName: 'Vietcombank',
      accountNumber: '0123456789',
      accountHolder: 'NGUYEN VAN CHU SAN',
      status: 'VERIFIED',
      adminNote: 'Seed demo: tài khoản đã xác minh',
      reviewedBy: admin.id,
      verifiedAt: new Date('2026-04-01T09:00:00.000Z'),
    },
    create: {
      id: '00000000-0000-0000-3000-000000000001',
      ownerId: owner.id,
      bankName: 'Vietcombank',
      accountNumber: '0123456789',
      accountHolder: 'NGUYEN VAN CHU SAN',
      status: 'VERIFIED',
      adminNote: 'Seed demo: tài khoản đã xác minh',
      reviewedBy: admin.id,
      verifiedAt: new Date('2026-04-01T09:00:00.000Z'),
    },
  });

  await db.bankAccount.upsert({
    where: { id: '00000000-0000-0000-3000-000000000002' },
    update: {
      ownerId: owner.id,
      bankName: 'ACB',
      accountNumber: '9876543210',
      accountHolder: 'NGUYEN VAN CHU SAN',
      status: 'PENDING',
      adminNote: null,
      reviewedBy: null,
      verifiedAt: null,
    },
    create: {
      id: '00000000-0000-0000-3000-000000000002',
      ownerId: owner.id,
      bankName: 'ACB',
      accountNumber: '9876543210',
      accountHolder: 'NGUYEN VAN CHU SAN',
      status: 'PENDING',
    },
  });

  const withdrawalSeeds = [
    {
      id: '00000000-0000-0000-4000-000000000001',
      amount: 1500000,
      status: 'PENDING',
      note: 'Seed demo: chờ admin duyệt rút tiền tuần này',
      adminNote: null,
      reviewedBy: null,
      reviewedAt: null,
      txType: 'WITHDRAWAL_REQUEST',
      txNote: 'Seed withdrawal demo - pending hold',
    },
    {
      id: '00000000-0000-0000-4000-000000000002',
      amount: 2200000,
      status: 'APPROVED',
      note: 'Seed demo: giải ngân đợt 1',
      adminNote: 'Seed demo: đã giải ngân thành công',
      reviewedBy: admin.id,
      reviewedAt: new Date('2026-04-05T10:30:00.000Z'),
      txType: 'WITHDRAWAL_REQUEST',
      txNote: 'Seed withdrawal demo - approved payout',
    },
    {
      id: '00000000-0000-0000-4000-000000000003',
      amount: 800000,
      status: 'REJECTED',
      note: 'Seed demo: tài khoản nhận tiền cần cập nhật',
      adminNote: 'Seed demo: sai tên chủ tài khoản, đã hoàn tiền về ví',
      reviewedBy: admin.id,
      reviewedAt: new Date('2026-04-08T16:45:00.000Z'),
      txType: 'WITHDRAWAL_REJECT',
      txNote: 'Seed withdrawal demo - rejected and released',
    },
  ];

  for (const withdrawalSeed of withdrawalSeeds) {
    await db.ownerWithdrawal.upsert({
      where: { id: withdrawalSeed.id },
      update: {
        ownerId: owner.id,
        bankAccountId: verifiedBankAccount.id,
        amount: withdrawalSeed.amount,
        status: withdrawalSeed.status,
        note: withdrawalSeed.note,
        adminNote: withdrawalSeed.adminNote,
        reviewedBy: withdrawalSeed.reviewedBy,
        reviewedAt: withdrawalSeed.reviewedAt,
      },
      create: {
        id: withdrawalSeed.id,
        ownerId: owner.id,
        bankAccountId: verifiedBankAccount.id,
        amount: withdrawalSeed.amount,
        status: withdrawalSeed.status,
        note: withdrawalSeed.note,
        adminNote: withdrawalSeed.adminNote,
        reviewedBy: withdrawalSeed.reviewedBy,
        reviewedAt: withdrawalSeed.reviewedAt,
      },
    });

    await db.ownerWalletTransaction.upsert({
      where: { withdrawalId: withdrawalSeed.id },
      update: {
        ownerId: owner.id,
        type: withdrawalSeed.txType,
        amount: withdrawalSeed.amount,
        note: withdrawalSeed.txNote,
      },
      create: {
        id: withdrawalSeed.id.replace('4000', '5000'),
        ownerId: owner.id,
        type: withdrawalSeed.txType,
        amount: withdrawalSeed.amount,
        withdrawalId: withdrawalSeed.id,
        note: withdrawalSeed.txNote,
      },
    });
  }

  console.log('Owner wallet demo balance: 25.000.000đ');
  console.log('Owner tier demo: ELITE');
  console.log('Owner branding demo: ready');
  console.log('Owner bank accounts demo: 1 verified, 1 pending');
  console.log('Owner withdrawals demo: pending, approved, rejected');
  console.log('Owner promotions demo: 3 vouchers');

  console.log('\n✅ Seed complete!');
  console.log('─────────────────────────────');
  console.log('Accounts (password: Test1234!):');
  console.log('  Admin:    admin@courtly.vn');
  console.log('  Owner:    owner@courtly.vn');
  console.log('  Customer: customer@courtly.vn');
  console.log('─────────────────────────────');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());

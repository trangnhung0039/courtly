import { z } from 'zod';
import { ID_TYPE } from '../constants/id-type.js';

const VN_PHONE = /^0[3-9]\d{8,9}$/;
const GOOGLE_MAPS = /google\.com\/maps|goo\.gl/;

export const verificationSubmissionSchema = z.object({
  owner_name: z.string().min(2).max(100),
  phone: z.string().regex(VN_PHONE, 'Số điện thoại không hợp lệ'),
  email: z.string().email('Email không hợp lệ'),

  id_type: z.nativeEnum(ID_TYPE),
  id_card_number: z.string().min(9).max(20),
  id_card_issued_date: z.string().date('Ngày cấp không hợp lệ'),
  id_card_issued_place: z.string().min(2).max(100),
  id_card_front_url: z.string().url('URL ảnh mặt trước không hợp lệ'),
  id_card_back_url: z.string().url('URL ảnh mặt sau không hợp lệ'),

  court_photo_overview: z.string().url('URL ảnh tổng quan không hợp lệ'),
  court_photo_signage: z.string().url('URL ảnh biển hiệu không hợp lệ'),
  court_photo_playing: z.string().url('URL ảnh sân chơi không hợp lệ'),
  court_photo_exterior: z.string().url('URL ảnh mặt ngoài không hợp lệ'),

  branch_name: z.string().min(2).max(150),
  address: z.string().min(5).max(255),
  district: z.string().min(1).max(50),
  city: z.string().min(1).max(50),
  google_maps_link: z.string().url().regex(GOOGLE_MAPS, 'Link phải là Google Maps'),

  agreed_terms: z.literal(true, {
    errorMap: () => ({ message: 'Vui lòng đồng ý điều khoản sử dụng' }),
  }),
  agreed_accuracy: z.literal(true, {
    errorMap: () => ({ message: 'Vui lòng xác nhận thông tin chính xác' }),
  }),
});

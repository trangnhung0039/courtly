import React from 'react';
import {
  Html,
  Head,
  Body,
  Container,
  Section,
  Text,
  Hr,
} from '@react-email/components';

const body = {
  backgroundColor: '#f4f9fd',
  fontFamily: 'Arial, sans-serif',
  margin: 0,
  padding: 0,
};

const container = {
  backgroundColor: '#ffffff',
  margin: '40px auto',
  padding: '32px',
  maxWidth: '480px',
  borderRadius: '16px',
};

const logo = {
  fontSize: '24px',
  fontWeight: 'bold',
  color: '#0F2854',
  textAlign: 'center',
  margin: '0 0 24px',
};

const content = { padding: '0' };

const heading = {
  fontSize: '18px',
  color: '#0F2854',
  margin: '0 0 12px',
};

const paragraph = {
  fontSize: '16px',
  color: '#4A6A8A',
  lineHeight: '1.5',
  margin: '0 0 16px',
};

const otpCode = {
  fontSize: '32px',
  fontWeight: 'bold',
  color: '#4988C4',
  textAlign: 'center',
  letterSpacing: '8px',
  margin: '24px 0',
  padding: '16px',
  backgroundColor: '#EAF3FA',
  borderRadius: '12px',
};

const hr = {
  borderColor: '#D6E6F2',
  margin: '24px 0',
};

const footer = {
  fontSize: '12px',
  color: '#7393B0',
  textAlign: 'center',
  margin: 0,
};

export function OtpVerificationEmail({ otp = '000000', name = '' }) {
  return React.createElement(
    Html,
    { lang: 'vi' },
    React.createElement(Head),
    React.createElement(
      Body,
      { style: body },
      React.createElement(
        Container,
        { style: container },
        React.createElement(Text, { style: logo }, 'Courtly'),
        React.createElement(
          Section,
          { style: content },
          React.createElement(Text, { style: heading }, `Xin chào ${name},`),
          React.createElement(
            Text,
            { style: paragraph },
            'Mã xác thực của bạn:'
          ),
          React.createElement(Text, { style: otpCode }, otp),
          React.createElement(
            Text,
            { style: paragraph },
            'Mã có hiệu lực trong 5 phút. Không chia sẻ mã này với bất kỳ ai.'
          )
        ),
        React.createElement(Hr, { style: hr }),
        React.createElement(
          Text,
          { style: footer },
          'Courtly — Nền tảng đặt sân cầu lông trực tuyến'
        )
      )
    )
  );
}

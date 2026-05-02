import React from 'react';
import {
  Html,
  Head,
  Body,
  Container,
  Section,
  Text,
  Button,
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
  fontSize: '20px',
  fontWeight: 'bold',
  color: '#0F2854',
  margin: '0 0 16px',
};

const paragraph = {
  fontSize: '16px',
  color: '#4A6A8A',
  lineHeight: '1.5',
  margin: '0 0 24px',
};

const noteBox = {
  backgroundColor: '#EAF3FA',
  borderRadius: '12px',
  padding: '16px',
  margin: '0 0 24px',
};

const noteText = {
  fontSize: '14px',
  color: '#1C4D8D',
  lineHeight: '1.5',
  margin: 0,
};

const button = {
  backgroundColor: '#4988C4',
  color: '#ffffff',
  padding: '14px 24px',
  borderRadius: '12px',
  fontWeight: 'bold',
  fontSize: '16px',
  textDecoration: 'none',
  display: 'inline-block',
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

export function VerificationRevisionEmail({
  name = '',
  adminNote = '',
  ownerUrl = 'http://localhost:3002',
}) {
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
          React.createElement(
            Text,
            { style: heading },
            `Chào ${name}`
          ),
          React.createElement(
            Text,
            { style: paragraph },
            'Hồ sơ xác minh của bạn cần bổ sung thông tin.'
          ),
          React.createElement(
            Section,
            { style: noteBox },
            React.createElement(
              Text,
              { style: noteText },
              React.createElement('strong', null, 'Nội dung cần bổ sung:'),
              ' ',
              adminNote
            )
          ),
          React.createElement(
            Button,
            { href: `${ownerUrl}/verification`, style: button },
            'Cập nhật hồ sơ'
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

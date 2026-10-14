import React from 'react';
import './Badge.css';

export type BadgeVariant =
  | 'up'
  | 'down'
  | 'neutral'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'default';

export const Badge = ({
  children,
  variant = 'neutral',
}: {
  children: React.ReactNode;
  variant?: BadgeVariant;
}) => {
  return <span className={`badge badge-${variant}`}>{children}</span>;
};

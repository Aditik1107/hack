import React from 'react';
import { Navbar } from '@/components/navbar/Navbar';
import { Footer } from '@/components/footer/Footer';
import { ThemeVideoBackground } from '@/components/ui/ThemeVideoBackground';

interface PageShellProps {
  children: React.ReactNode;
  onOpenRoleModal: () => void;
}

export const PageShell: React.FC<PageShellProps> = ({ children, onOpenRoleModal }) => {
  return (
    <div className="relative flex min-h-screen flex-col text-text-main transition-colors duration-200">
      <ThemeVideoBackground />
      <Navbar onOpenRoleModal={onOpenRoleModal} />
      <main className="relative flex-1">{children}</main>
      <Footer />
    </div>
  );
};

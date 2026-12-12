import React from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui/button';
import { Plus } from 'lucide-react';

interface FloatingActionButtonProps {
  onClick: () => void;
}

// Portaled to <body> so the page-enter slide in Layout (a transform) doesn't drag this fixed button along.
const FloatingActionButton: React.FC<FloatingActionButtonProps> = ({ onClick }) => {
  return createPortal(
    <Button
      onClick={onClick}
      size="icon"
      variant="default"
      className="fixed bottom-24 right-5 z-30 h-14 w-14 rounded-full shadow-[0_10px_30px_-8px_var(--glow)] ring-4 ring-background/60 hover:scale-110 
                 transition-transform md:bottom-6 p-0
                 animate-in fade-in zoom-in-75 duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:animate-none"
    >
      <Plus className="h-6 w-6" />
    </Button>,
    document.body
  );
};

export default FloatingActionButton;

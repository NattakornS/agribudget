import React from 'react';
import { Button } from '@/components/ui/button';
import { Plus } from 'lucide-react';

interface FloatingActionButtonProps {
  onClick: () => void;
}

const FloatingActionButton: React.FC<FloatingActionButtonProps> = ({ onClick }) => {
  return (
    <Button
      onClick={onClick}
      size="icon"
      variant="default"
      className="fixed bottom-24 right-5 z-30 h-14 w-14 rounded-full shadow-[0_10px_30px_-8px_var(--glow)] ring-4 ring-background/60 hover:scale-110 
                 transition-transform duration-200 md:bottom-6 p-0"
    >
      <Plus className="h-6 w-6" />
    </Button>
  );
};

export default FloatingActionButton;

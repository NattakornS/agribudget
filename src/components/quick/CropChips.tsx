import type { Crop } from '@/types';
import { cropImage } from "@/services/cropPhotoService";
import { cn } from '@/lib/utils';

interface CropChipsProps {
  crops: Crop[];
  value: string;
  onChange: (cropId: string) => void;
  invalid?: boolean;
}

const CropChips = ({ crops, value, onChange, invalid }: CropChipsProps) => (
  <div
    role="radiogroup"
    className={cn(
      'flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 snap-x',
      invalid && 'rounded-md ring-2 ring-destructive/60',
    )}
  >
    {crops.map((crop) => {
      const selected = crop.id === value;
      return (
        <button
          key={crop.id}
          type="button"
          role="radio"
          aria-checked={selected}
          onClick={() => onChange(crop.id)}
          className={cn(
            'snap-start shrink-0 flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors',
            selected
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-input bg-background hover:bg-muted',
          )}
        >
          {cropImage(crop) && (
            <img src={cropImage(crop)!} alt="" className="h-5 w-5 rounded-full object-cover" />
          )}
          {crop.name}
        </button>
      );
    })}
  </div>
);

export default CropChips;

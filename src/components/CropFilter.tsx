import { useCropFilter } from '@/contexts/CropFilterContext';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, SelectSeparator } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Share2, Sprout } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';

const CropFilter = () => {
  const { t } = useLanguage();
  const { ownedCrops, sharedCrops, selectedCropId, setSelectedCropId, loading } = useCropFilter();
  const allCrops = [...ownedCrops, ...sharedCrops];
  const selectedCrop = allCrops.find(crop => crop.id === selectedCropId);

  if (loading) {
    return <Skeleton className="h-9 w-28 rounded-full" />;
  }

  return (
    <Select
      value={selectedCropId || 'all'}
      onValueChange={(value) => setSelectedCropId(value === 'all' ? null : value)}
    >
      <SelectTrigger
        aria-label={t('dash.allCrops')}
        className="glass h-9 min-w-0 max-w-[9.5rem] gap-1.5 rounded-full border !px-3 text-sm shadow-none sm:max-w-[14rem] [&_[data-slot=select-value]]:truncate"
      >
        {selectedCrop?._shared ? (
          <Share2 className="h-4 w-4 shrink-0 text-primary" />
        ) : (
          <Sprout className="h-4 w-4 shrink-0 text-primary" />
        )}
        <SelectValue placeholder={t('dash.allCrops')} />
      </SelectTrigger>
      <SelectContent align="end">
        <SelectItem value="all">{t('dash.allCrops')}</SelectItem>
        {ownedCrops.map((crop) => (
          <SelectItem key={crop.id} value={crop.id}>
            {crop.name}
          </SelectItem>
        ))}
        {sharedCrops.length > 0 && (
          <>
            <SelectSeparator />
            <div className="px-2 py-1 text-xs text-muted-foreground">{t('cropsPage.shared')}</div>
            {sharedCrops.map((crop) => (
              <SelectItem key={crop.id} value={crop.id}>
                <span className="flex items-center gap-1">
                  {/* <Share2 className="h-3 w-3 shrink-0" /> */}
                  {crop.name}
                </span>
              </SelectItem>
            ))}
          </>
        )}
      </SelectContent>
    </Select>
  );
};

export default CropFilter;

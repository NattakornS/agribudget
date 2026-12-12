import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCropFilter } from '@/contexts/CropFilterContext';

interface FirstTimeUserRedirectProps {
  children: React.ReactNode;
}

const FirstTimeUserRedirect = ({ children }: FirstTimeUserRedirectProps) => {
  // Reuses the crops CropFilterProvider already loads instead of fetching them again
  const { crops, loading, error } = useCropFilter();
  const navigate = useNavigate();
  const [checked, setChecked] = useState(
    () => window.location.pathname.includes('/crops') || !!sessionStorage.getItem('openCropModal'),
  );

  useEffect(() => {
    if (checked || loading) return;
    setChecked(true);
    // If the user has no crops, send them to the crops page with the add form open
    if (!error && crops.length === 0) {
      sessionStorage.setItem('openCropModal', 'true');
      navigate('/crops');
    }
  }, [checked, loading, error, crops.length, navigate]);

  if (!checked) {
    return (
      <div className="flex items-center justify-center min-h-screen min-w-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return <>{children}</>;
};

export default FirstTimeUserRedirect;

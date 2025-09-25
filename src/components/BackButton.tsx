import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";

interface BackButtonProps {
  to?: string;
  text?: string;
  variant?: "default" | "ghost" | "outline";
  className?: string;
}

export const BackButton = ({ 
  to, 
  text = "Back", 
  variant = "ghost",
  className = ""
}: BackButtonProps) => {
  const navigate = useNavigate();
  const { subdomain } = useParams();
  const [searchParams] = useSearchParams();
  const isDemoMode = searchParams.get('mode') === 'demo';

  const handleBack = () => {
    if (to) {
      // If it's a demo route, ensure demo mode is preserved
      if (isDemoMode && to.includes('/dashboard')) {
        const demoUrl = `/r/${subdomain}/dashboard?mode=demo`;
        navigate(demoUrl);
      } else if (isDemoMode && !to.includes('?mode=demo')) {
        navigate(`${to}?mode=demo`);
      } else {
        navigate(to);
      }
    } else {
      // Fallback to browser back if no specific route provided
      window.history.back();
    }
  };

  return (
    <Button 
      variant={variant}
      size="sm"
      onClick={handleBack}
      className={`text-muted-foreground hover:text-foreground ${className}`}
    >
      <ArrowLeft className="w-4 h-4 mr-2" />
      {text}
    </Button>
  );
};
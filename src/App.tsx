import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { MailWorkspace } from "@/features/mail";

export function App() {
  return (
    <ThemeProvider defaultTheme="light">
      <TooltipProvider delayDuration={300}>
        <MailWorkspace />
      </TooltipProvider>
    </ThemeProvider>
  );
}

export default App;

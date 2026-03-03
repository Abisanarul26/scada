import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { PLANT_NAME } from "@/config/constants"
import { useEffect, useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Sparkles, Loader2 } from "lucide-react"

export function LoginForm({
  className,
  ...props
}: React.ComponentProps<"form">) {
  const [welcomeMessage, setWelcomeMessage] = useState("Welcome back")

  /* AI Message State */
  const [aiMessage, setAiMessage] = useState<string | null>(null)
  const [showAiMessage, setShowAiMessage] = useState(false)

  useEffect(() => {
    // 1. Set Time-based greeting
    const hour = new Date().getHours()
    if (hour < 12) {
      setWelcomeMessage("Good morning")
    } else if (hour < 18) {
      setWelcomeMessage("Good afternoon")
    } else {
      setWelcomeMessage("Good evening")
    }

    // 2. Fetch AI Message
    const fetchAiMessage = async () => {
      try {
        const res = await fetch('/api/ai/generate-message', { method: 'POST' });
        if (res.ok) {
          const data = await res.json();
          if (data.message && data.isConfigured) {
            setAiMessage(data.message);
            // Start cycle: Show Greeting -> Wait -> Show AI -> Wait -> Loop? 
            // Or just Greeting -> AI Message
            setTimeout(() => setShowAiMessage(true), 2500); // Show AI message after 2.5s
          }
        }
      } catch (e) {
        console.error("Failed to fetch AI welcome", e);
      }
    };
    fetchAiMessage();
  }, [])

  return (
    <form className={cn("flex flex-col gap-6", className)} {...props}>
      <div className="flex flex-col items-center gap-2 text-center">
        <div className="h-[60px] flex items-center justify-center relative w-full">
          <AnimatePresence mode="wait">
            {!showAiMessage ? (
              <motion.div
                key="greeting"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="absolute inset-0 flex flex-col items-center"
              >
                <h1 className="text-2xl font-bold">{welcomeMessage}</h1>
                <p className="text-muted-foreground text-sm text-balance">
                  Login to {PLANT_NAME} dashboard
                </p>
              </motion.div>
            ) : (
              <motion.div
                key="ai-msg"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="absolute inset-0 flex flex-col items-center justify-center"
              >
                <div className="flex items-center gap-2 mb-1">
                  <Sparkles className="h-4 w-4 text-purple-500" />
                  <span className="text-xs font-medium text-purple-500 uppercase tracking-wide">Plant Insights</span>
                </div>
                <p className="text-sm font-medium text-center text-foreground/90 px-4 line-clamp-2 leading-relaxed">
                  {aiMessage}
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
      <div className="grid gap-6">
        <div className="grid gap-3">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" placeholder="m@example.com" required />
        </div>
        <div className="grid gap-3">
          <div className="flex items-center">
            <Label htmlFor="password">Password</Label>
            <a
              href="#"
              className="ml-auto text-sm underline-offset-4 hover:underline"
            >
              Forgot your password?
            </a>
          </div>
          <Input id="password" type="password" required />
        </div>
        <Button type="submit" className="w-full">
          Login
        </Button>
        <div className="after:border-border relative text-center text-sm after:absolute after:inset-0 after:top-1/2 after:z-0 after:flex after:items-center after:border-t">
          <span className="bg-background text-muted-foreground relative z-10 px-2">
            Or continue with
          </span>
        </div>
        <Button variant="outline" className="w-full">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
            <path
              d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"
              fill="currentColor"
            />
          </svg>
          Login with GitHub
        </Button>
      </div>
      <div className="text-center text-sm">
        Don&apos;t have an account?{" "}
        <a href="#" className="underline underline-offset-4">
          Sign up
        </a>
      </div>
    </form>
  )
}

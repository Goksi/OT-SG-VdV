import { Info, Menu } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { AboutDialog } from '@/features/about/AboutDialog'
import { strings } from '@/i18n/strings'

export function HeaderMenu() {
  const [aboutOpen, setAboutOpen] = useState(false)
  return (
    <>
      {/* Non-modal: a modal menu opening a modal dialog can leave <body> with pointer-events: none. */}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="min-h-11 min-w-11 text-primary-foreground hover:bg-white/15 hover:text-primary-foreground"
            aria-label={strings.nav.menu}
          >
            <Menu />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-44">
          <DropdownMenuItem className="min-h-11" onSelect={() => setAboutOpen(true)}>
            <Info />
            {strings.about.title}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <AboutDialog open={aboutOpen} onOpenChange={setAboutOpen} />
    </>
  )
}

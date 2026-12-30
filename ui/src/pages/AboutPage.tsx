import { ExternalLink, Github } from "lucide-react"
import IconSvg from "@/assets/icon.svg"
import { BoardBanner } from "@/components/board/BoardBanner"
import { PageHeader } from "@/components/page/PageHeader"
import { Button } from "@/components/ui/button"
import { openUrl } from "@/lib/fusion-bridge"
import type { ModelPayload } from "@/types"

const REPOSITORY = "https://github.com/bradandersonjr/ParametricGuitarFretboardMaker"
const TITLE = "mb-1.5 text-sm font-bold font-heading wide:mb-2 wide:text-lg"
const TEXT = "text-sm wide:text-[15px] leading-relaxed text-muted-foreground"

export function AboutPage({ version, payload }: { version: string; payload: ModelPayload | null }) {
  return (
    <div className="flex flex-col flex-1 min-h-0">
      <PageHeader title="About" description="About this project and its creator." />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <BoardBanner payload={payload}>
          <div className="flex items-center gap-3 wide:gap-4">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary wide:size-14">
              <img src={IconSvg} alt="" className="size-8 brightness-0 invert wide:size-10" />
            </span>
            <div>
              <h2 className="text-base font-bold font-heading leading-tight wide:text-2xl">Parametric Guitar: Fretboard Maker</h2>
              <p className="mt-1 text-xs text-muted-foreground wide:text-sm">Version {version}</p>
            </div>
          </div>
          <p className="text-sm wide:text-[15px] leading-relaxed">
            A specialized fretboard design tool for Autodesk Fusion. Design custom
            fretboards with precise control over scale length, fret positions, string
            spacing, and more — with a drawing that follows every change.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button className="wide:h-10 wide:px-8" onClick={() => openUrl(REPOSITORY)}><Github />GitHub</Button>
            <Button className="wide:h-10 wide:px-8" variant="outline" onClick={() => openUrl(`${REPOSITORY}/releases`)}><ExternalLink />Releases</Button>
          </div>
        </BoardBanner>
        <div className="grid gap-6 p-5 wide:grid-cols-3 wide:gap-10 wide:px-10 wide:py-8 ultrawide:max-w-[2000px]">
          <section>
            <h2 className={TITLE}>The Parametric Guitar Project</h2>
            <p className={TEXT}>
              Fretboard Maker is part of a living knowledge base dedicated to leveraging Autodesk Fusion
              for the development of parametric guitars through a modular framework.
            </p>
            <Button variant="outline" className="mt-4" onClick={() => openUrl("https://parametricguitar.com")}>
              <ExternalLink />parametricguitar.com
            </Button>
          </section>
          <section>
            <h2 className={TITLE}>Built by brad anderson jr</h2>
            <p className={TEXT}>Maker, builder, and open-source enthusiast.</p>
            <Button variant="outline" className="mt-4" onClick={() => openUrl("https://bradandersonjr.com")}>
              <ExternalLink />bradandersonjr.com
            </Button>
          </section>
          <section>
            <h2 className={TITLE}>Made with</h2>
            <p className={TEXT}>React, TypeScript, Tailwind CSS and shadcn/ui. Powered by the Autodesk Fusion API.</p>
          </section>
        </div>
      </div>
    </div>
  )
}

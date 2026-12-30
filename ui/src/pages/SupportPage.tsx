import { Bug, Coffee, GitPullRequest, Github, Heart, Lightbulb } from "lucide-react"
import { BoardBanner } from "@/components/board/BoardBanner"
import { PageHeader } from "@/components/page/PageHeader"
import { Button } from "@/components/ui/button"
import { openUrl } from "@/lib/fusion-bridge"
import type { ModelPayload } from "@/types"

const REPOSITORY = "https://github.com/bradandersonjr/ParametricGuitarFretboardMaker"

const OTHER_WAYS = [
  { title: "Report a bug", text: "Say what you did and what happened, so it can be found and fixed.", url: `${REPOSITORY}/issues`, icon: Bug },
  { title: "Request a feature", text: "Describe what you are trying to build and what would help.", url: `${REPOSITORY}/issues`, icon: Lightbulb },
  { title: "Submit a pull request", text: "The source is open, and changes to it are welcome.", url: `${REPOSITORY}/pulls`, icon: GitPullRequest },
]

export function SupportPage({ payload }: { payload: ModelPayload | null }) {
  return (
    <div className="flex flex-col flex-1 min-h-0">
      <PageHeader title="Support" description="Help keep this project alive and growing." />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <BoardBanner payload={payload}>
          <h2 className="flex items-center gap-3 text-lg font-bold font-heading wide:text-2xl">
            <Heart className="size-5 wide:size-6 shrink-0 fill-red-500 text-red-500" />
            Support This Project
          </h2>
          <p className="text-sm wide:text-[15px] leading-relaxed">
            Parametric Guitar: Fretboard Maker is a free, open-source tool built with passion.
            If it's helped you design custom fretboards, consider buying me a coffee
            to keep development going.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button className="wide:h-10 wide:px-8" onClick={() => openUrl("https://ko-fi.com/bradandersonjr")}><Coffee />Support on Ko-fi</Button>
            <Button className="wide:h-10 wide:px-8" variant="outline" onClick={() => openUrl(REPOSITORY)}><Github />Star on GitHub</Button>
          </div>
        </BoardBanner>
        <div className="p-5 wide:px-10 wide:py-7">
          <h2 className="mb-3 text-sm font-bold font-heading wide:mb-4 wide:text-lg">Other ways to help</h2>
          <div className="grid gap-3 wide:grid-cols-3 wide:gap-4 ultrawide:max-w-[2000px]">
            {OTHER_WAYS.map(({ title, text, url, icon: Icon }) => (
              <button
                key={title}
                onClick={() => openUrl(url)}
                className="flex items-start gap-3 rounded-xl border border-border bg-card p-4 text-left transition-colors hover:border-primary wide:gap-4 wide:p-5"
              >
                <Icon className="mt-0.5 size-5 shrink-0 text-primary wide:size-6" />
                <span>
                  <span className="block text-sm font-semibold wide:text-base">{title}</span>
                  <span className="mt-1 block text-xs leading-relaxed text-muted-foreground wide:text-sm">{text}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

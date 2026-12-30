import { PageHeader } from "@/components/page/PageHeader"
import { ScrollArea } from "@/components/ui/scroll-area"
import { openUrl } from "@/lib/fusion-bridge"
import { IconBrandYoutube, IconBrandFacebook, IconBrandDiscord, IconBrowser } from "@tabler/icons-react"

const PLACES = [
  {
    title: "YouTube Channel",
    text: "Watch tutorials, demos, and updates about parametric guitar design.",
    link: "@bradandersonjr",
    url: "https://www.youtube.com/@bradandersonjr",
    icon: IconBrandYoutube,
    tileClass: "bg-red-600",
  },
  {
    title: "Website",
    text: "Official website with documentation, resources, and project information.",
    link: "parametricguitar.com",
    url: "https://parametricguitar.com",
    icon: IconBrowser,
    tileClass: "bg-primary",
  },
  {
    title: "Discord Server",
    text: "Join our Discord community to chat with other users, ask questions, and share your designs.",
    link: "The Parametric Guitar Project",
    url: "https://discord.gg/KQ8NvAFksZ",
    icon: IconBrandDiscord,
    tileClass: "bg-indigo-500",
  },
  {
    title: "Facebook Group",
    text: "Connect with luthiers using Autodesk Fusion in the Fusion 360 Luthiers community.",
    link: "Fusion 360 Luthiers",
    url: "https://www.facebook.com/groups/Fusion360Luthiers/",
    icon: IconBrandFacebook,
    tileClass: "bg-blue-600",
  },
]

const LISTS = [
  {
    title: "Community Guidelines",
    items: [
      "Be respectful and constructive in all discussions",
      "Share your designs and get feedback from the community",
      "Help others by answering questions and sharing knowledge",
      "Report bugs and suggest improvements on GitHub",
      "Have fun and enjoy the luthier community!",
    ],
  },
  {
    title: "Ways to Contribute",
    items: [
      "Share your guitar designs with the community",
      "Provide feedback and suggestions for improvements",
      "Report bugs and issues on GitHub",
      "Help other users in the Discord or Facebook group",
      "Create tutorials or documentation",
    ],
  },
]

export function CommunityPage() {
  return (
    <div className="flex flex-col flex-1 min-h-0">
      <PageHeader title="Community" description="Connect with other users and stay updated." />

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-4 wide:space-y-8 wide:px-6 wide:py-6 ultrawide:mx-auto ultrawide:max-w-[2400px]">
          <div className="space-y-4 wide:grid wide:grid-cols-2 wide:gap-4 wide:space-y-0 fullwidth:grid-cols-4">
            {PLACES.map(({ title, text, link, url, icon: Icon, tileClass }) => (
              <button
                key={title}
                onClick={() => openUrl(url)}
                className="w-full rounded-xl border border-border bg-card p-4 text-left transition-colors hover:border-primary wide:p-6"
              >
                <div className="flex items-start gap-3 wide:h-full wide:flex-col wide:gap-5">
                  <div className={`grid size-10 shrink-0 place-items-center rounded-lg wide:size-14 wide:rounded-xl ${tileClass}`}>
                    <Icon className="size-6 text-white wide:size-8" stroke={2} />
                  </div>
                  <div className="flex-1 min-w-0 wide:flex wide:flex-col">
                    <h3 className="text-sm font-semibold font-heading wide:text-lg">{title}</h3>
                    <p className="text-xs text-muted-foreground mt-1 wide:mt-2 wide:text-sm wide:leading-relaxed">{text}</p>
                    <p className="mt-2 text-xs font-semibold underline decoration-primary decoration-2 underline-offset-4 wide:mt-auto wide:pt-5 wide:text-sm">{link} →</p>
                  </div>
                </div>
              </button>
            ))}
          </div>

          <div className="border-t border-border/50 my-4 wide:hidden" />

          <div className="space-y-4 wide:grid wide:grid-cols-2 wide:gap-4 wide:space-y-0">
            {LISTS.map(({ title, items }) => (
              <section key={title} className="wide:px-6">
                <h2 className="text-sm font-semibold font-heading mb-2 wide:mb-4 wide:text-lg">{title}</h2>
                <ul className="list-disc list-inside space-y-1 ml-2 text-xs text-muted-foreground wide:ml-5 wide:list-outside wide:space-y-2.5 wide:text-[15px]">
                  {items.map((item) => <li key={item}>{item}</li>)}
                </ul>
              </section>
            ))}
          </div>
        </div>
      </ScrollArea>
    </div>
  )
}

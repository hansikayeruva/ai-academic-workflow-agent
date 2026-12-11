import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {title:"StudyFlow — Academic Workflow Agent",description:"A deadline-aware study planning application and interactive software engineering portfolio demo.",icons:{icon:"/favicon.svg"}};
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>){
  return <html lang="en"><body>{children}</body></html>;
}

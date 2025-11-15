"use client"

import { useSession } from "next-auth/react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { User, Building2, Clock } from "lucide-react"
import { cn } from "@/lib/utils"

export interface UserProfileDisplayProps {
  className?: string
  showEmail?: boolean
  showBadge?: boolean
  size?: "sm" | "md" | "lg"
}

export function UserProfileDisplay({
  className,
  showEmail = true,
  showBadge = true,
  size = "md",
}: UserProfileDisplayProps) {
  const { data: session, status } = useSession()

  if (status === "loading") {
    return (
      <div className={cn("flex items-center space-x-3", className)}>
        <Skeleton className={cn(
          "rounded-full",
          size === "sm" && "h-8 w-8",
          size === "md" && "h-10 w-10",
          size === "lg" && "h-12 w-12"
        )} />
        <div className="space-y-2">
          <Skeleton className="h-4 w-24" />
          {showEmail && <Skeleton className="h-3 w-32" />}
        </div>
      </div>
    )
  }

  if (status === "unauthenticated" || !session?.user) {
    return null
  }

  const { user } = session
  const initials = user.name
    ?.split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase() || "U"

  const avatarSize = {
    sm: "h-8 w-8 text-xs",
    md: "h-10 w-10 text-sm",
    lg: "h-12 w-12 text-base",
  }[size]

  const textSize = {
    sm: "text-sm",
    md: "text-base",
    lg: "text-lg",
  }[size]

  const emailSize = {
    sm: "text-xs",
    md: "text-sm",
    lg: "text-base",
  }[size]

  return (
    <div className={cn("flex items-center space-x-3", className)}>
      <Avatar className={avatarSize}>
        <AvatarImage src={user.image || undefined} alt={user.name || "User"} />
        <AvatarFallback className="bg-blue-100 text-blue-700">
          {user.isGuest ? <User className="h-4 w-4" /> : initials}
        </AvatarFallback>
      </Avatar>
      
      <div className="flex-1 min-w-0">
        <div className="flex items-center space-x-2">
          <p className={cn("font-medium text-slate-900 truncate", textSize)}>
            {user.name || "Unknown User"}
          </p>
          
          {showBadge && (
            <Badge
              variant={user.isGuest ? "secondary" : "default"}
              className={cn(
                "text-xs",
                user.isGuest 
                  ? "bg-amber-100 text-amber-800 hover:bg-amber-200" 
                  : "bg-blue-100 text-blue-800 hover:bg-blue-200"
              )}
            >
              {user.isGuest ? (
                <>
                  <Clock className="mr-1 h-3 w-3" />
                  Guest
                </>
              ) : (
                <>
                  <Building2 className="mr-1 h-3 w-3" />
                  SSO
                </>
              )}
            </Badge>
          )}
        </div>
        
        {showEmail && user.email && (
          <p className={cn("text-slate-500 truncate", emailSize)}>
            {user.email}
          </p>
        )}
      </div>
    </div>
  )
}
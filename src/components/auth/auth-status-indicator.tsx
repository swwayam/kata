"use client"

import { useSession } from "next-auth/react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import { UserProfileDisplay } from "./user-profile-display"
import { SignOutButton } from "./signout-button"
import { Skeleton } from "@/components/ui/skeleton"
import { ChevronDown, Settings, User } from "lucide-react"
import { cn } from "@/lib/utils"

export interface AuthStatusIndicatorProps {
  className?: string
  showDropdown?: boolean
  showSettings?: boolean
}

export function AuthStatusIndicator({
  className,
  showDropdown = true,
  showSettings = false,
}: AuthStatusIndicatorProps) {
  const { data: session, status } = useSession()

  if (status === "loading") {
    return (
      <div className={cn("flex items-center space-x-2", className)}>
        <Skeleton className="h-8 w-8 rounded-full" />
        <Skeleton className="h-4 w-24" />
      </div>
    )
  }

  if (status === "unauthenticated" || !session?.user) {
    return null
  }

  if (!showDropdown) {
    return (
      <div className={cn("flex items-center space-x-3", className)}>
        <UserProfileDisplay size="sm" showEmail={false} />
        <SignOutButton 
          size="sm" 
          variant="ghost" 
          showConfirmDialog={false}
        />
      </div>
    )
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className={cn(
            "flex items-center space-x-2 h-auto p-2 hover:bg-slate-100",
            className
          )}
        >
          <UserProfileDisplay 
            size="sm" 
            showEmail={false} 
            showBadge={false}
          />
          <ChevronDown className="h-4 w-4 text-slate-500" />
        </Button>
      </DropdownMenuTrigger>
      
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="p-0">
          <UserProfileDisplay 
            className="p-3" 
            size="md" 
            showEmail={true} 
            showBadge={true}
          />
        </DropdownMenuLabel>
        
        <DropdownMenuSeparator />
        
        <DropdownMenuItem className="cursor-pointer">
          <User className="mr-2 h-4 w-4" />
          Profile
        </DropdownMenuItem>
        
        {showSettings && (
          <DropdownMenuItem className="cursor-pointer">
            <Settings className="mr-2 h-4 w-4" />
            Settings
          </DropdownMenuItem>
        )}
        
        <DropdownMenuSeparator />
        
        <DropdownMenuItem asChild>
          <SignOutButton 
            variant="ghost" 
            className="w-full justify-start text-red-600 hover:text-red-700 hover:bg-red-50"
            showConfirmDialog={true}
          />
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
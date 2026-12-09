/**
 * Composants de base de Fabrics (bouton, menu déroulant, info-bulle…), partagés par l'application et
 * l'éditeur. Point d'entrée léger (`@fabrics/viewer/primitives`) : ni moteur 3D ni scène, pour que
 * l'accueil puisse les charger.
 */
export { Button, buttonVariants } from './button'
export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
} from './dialog'
export {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from './dropdown-menu'
export { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from './popover'
export { Switch } from './switch'
export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './tooltip'

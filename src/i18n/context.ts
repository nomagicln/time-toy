import { createContext, useContext } from 'react'
import { makeLocale } from './locale'

export const LocaleContext = createContext(makeLocale('en'))
export const useLocale = () => useContext(LocaleContext)

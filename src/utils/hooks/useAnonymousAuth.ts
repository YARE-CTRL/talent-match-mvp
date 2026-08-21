import { useEffect } from 'react'
import { createClient } from '@/utils/supabase/client'

export function useAnonymousAuth() {
  useEffect(() => {
    const setupAuth = async () => {
      const supabase = createClient()
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        const { error } = await supabase.auth.signInAnonymously()
        if (error) {
          console.error('Error with anonymous login:', error)
        }
      }
    }
    setupAuth()
  }, [])
}

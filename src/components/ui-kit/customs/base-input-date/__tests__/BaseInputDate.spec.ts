import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { vuetify } from '@/plugins/vuetify'
import BaseInputDate from '../BaseInputDate.vue'

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
)

describe('BaseInputDate', () => {
  it.each([false, true])('affiche en rouge l’erreur du formulaire parent (champ quitté vide avant : %s)', async (touched) => {
    const wrapper = mount(BaseInputDate, {
      props: { label: 'Dates *', datepicker: { multiple: 'range' } },
      global: { plugins: [vuetify] }
    })
    if (touched) await wrapper.find('input').trigger('blur')

    await wrapper.setProps({ errorMessages: 'Dates requises' })
    await nextTick()
    expect(wrapper.find('.v-input--error').text()).toContain('Dates requises')

    await wrapper.setProps({ errorMessages: '' })
    await nextTick()
    expect(wrapper.text()).not.toContain('Dates requises')
  })
})

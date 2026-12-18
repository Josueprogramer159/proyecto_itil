import { modalState, showModal, closeModal, modal } from '../engine/modal.js'

export function useModal() {
  return { modalState, showModal, closeModal, modal }
}

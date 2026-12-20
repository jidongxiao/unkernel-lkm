typedef unsigned int uint32_t;

extern uint32_t b_add(uint32_t value);

volatile uint32_t c_counter = 1;

uint32_t c_run(void)
{
    c_counter++;
    return b_add(5);
}

uint32_t c_get_counter(void)
{
    return c_counter;
}
